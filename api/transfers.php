<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

try {
    $pdo = get_db();
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        if (isset($_GET['id'])) {
            $transferId = (int) $_GET['id'];
            if ($transferId <= 0) {
                json_error('Invalid transfer ID.', 400);
            }

            $stmt = $pdo->prepare(
                "SELECT
                    t.*,
                    sa.customer_id AS sender_customer_id,
                    sc.full_name AS sender_name,
                    sc.email AS sender_email,
                    sc.country AS sender_country,
                    ra.customer_id AS recipient_customer_id,
                    rc.full_name AS recipient_name,
                    rc.email AS recipient_email,
                    rc.country AS recipient_country,
                    er.rate_timestamp
                 FROM transfers t
                 JOIN accounts sa ON t.sender_account_id = sa.account_id
                 JOIN customers sc ON sa.customer_id = sc.customer_id
                 JOIN accounts ra ON t.recipient_account_id = ra.account_id
                 JOIN customers rc ON ra.customer_id = rc.customer_id
                 JOIN exchange_rates er ON t.rate_id = er.rate_id
                 WHERE t.transfer_id = ?"
            );
            $stmt->execute([$transferId]);
            $transfer = $stmt->fetch();
            if (!$transfer) {
                json_error('Transfer not found.', 404);
            }

            $histStmt = $pdo->prepare(
                'SELECT * FROM transaction_records WHERE transfer_id = ? ORDER BY created_at ASC, record_id ASC'
            );
            $histStmt->execute([$transferId]);
            $history = $histStmt->fetchAll();

            json_response([
                'ok'       => true,
                'transfer' => $transfer,
                'history'  => $history,
            ]);
        }

        $where = [];
        $params = [];

        if (!empty($_GET['status']) && strtoupper((string) $_GET['status']) !== 'ALL') {
            $where[] = 't.status = ?';
            $params[] = strtoupper(trim((string) $_GET['status']));
        }
        if (!empty($_GET['q'])) {
            $q = '%' . trim((string) $_GET['q']) . '%';
            $where[] = '(sc.full_name LIKE ? OR rc.full_name LIKE ? OR t.idempotency_key LIKE ? OR t.source_currency LIKE ? OR t.destination_currency LIKE ?)';
            array_push($params, $q, $q, $q, $q, $q);
        }

        $sql = "SELECT
                    t.*,
                    sc.full_name AS sender_name,
                    rc.full_name AS recipient_name,
                    (SELECT COUNT(*) FROM transaction_records tr WHERE tr.transfer_id = t.transfer_id) AS event_count
                FROM transfers t
                JOIN accounts sa ON t.sender_account_id = sa.account_id
                JOIN customers sc ON sa.customer_id = sc.customer_id
                JOIN accounts ra ON t.recipient_account_id = ra.account_id
                JOIN customers rc ON ra.customer_id = rc.customer_id";

        if ($where) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY t.created_at DESC, t.transfer_id DESC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        json_response([
            'ok'        => true,
            'transfers' => $stmt->fetchAll(),
        ]);
    }

    if ($method === 'POST') {
        $data = read_json_body();
        $senderAccountId = (int) ($data['sender_account_id'] ?? 0);
        $recipientAccountId = (int) ($data['recipient_account_id'] ?? 0);
        $sourceAmount = round((float) ($data['source_amount'] ?? 0), 2);
        $idempotencyKey = trim((string) ($data['idempotency_key'] ?? ''));
        $executionMode = strtolower(trim((string) ($data['execution_mode'] ?? 'instant')));

        if ($senderAccountId <= 0 || $recipientAccountId <= 0) {
            json_error('Please select both sender and recipient accounts.', 422);
        }
        if ($senderAccountId === $recipientAccountId) {
            json_error('Sender and recipient accounts must be different.', 422);
        }
        if ($sourceAmount <= 0) {
            json_error('Transfer amount must be greater than zero.', 422);
        }
        if ($idempotencyKey === '') {
            json_error('An idempotency key is required to guarantee duplicate-safe execution.', 422);
        }
        if (!in_array($executionMode, ['instant', 'staged'], true)) {
            $executionMode = 'instant';
        }

        // 1. Idempotency protection: safely return existing transfer without duplicating charge
        $dupStmt = $pdo->prepare(
            "SELECT t.*, sc.full_name AS sender_name, rc.full_name AS recipient_name
             FROM transfers t
             JOIN accounts sa ON t.sender_account_id = sa.account_id
             JOIN customers sc ON sa.customer_id = sc.customer_id
             JOIN accounts ra ON t.recipient_account_id = ra.account_id
             JOIN customers rc ON ra.customer_id = rc.customer_id
             WHERE t.idempotency_key = ?"
        );
        $dupStmt->execute([$idempotencyKey]);
        $existing = $dupStmt->fetch();
        if ($existing) {
            json_response([
                'ok'                => true,
                'idempotent_replay' => true,
                'transfer'          => $existing,
                'message'           => "Idempotency key '{$idempotencyKey}' already processed — returning existing transfer #{$existing['transfer_id']} without duplicate debit.",
            ], 200);
        }

        // 2. Begin ACID Transaction
        $pdo->beginTransaction();

        // Deterministic lock order prevents deadlocks
        $firstId = min($senderAccountId, $recipientAccountId);
        $secondId = max($senderAccountId, $recipientAccountId);
        $lockStmt = $pdo->prepare(
            'SELECT a.*, c.full_name
             FROM accounts a
             JOIN customers c ON a.customer_id = c.customer_id
             WHERE a.account_id IN (?, ?)
             ORDER BY a.account_id ASC
             FOR UPDATE'
        );
        $lockStmt->execute([$firstId, $secondId]);
        $rows = $lockStmt->fetchAll();

        $accountsById = [];
        foreach ($rows as $row) {
            $accountsById[(int) $row['account_id']] = $row;
        }

        if (!isset($accountsById[$senderAccountId]) || !isset($accountsById[$recipientAccountId])) {
            $pdo->rollBack();
            json_error('Sender or recipient account not found.', 404);
        }

        $sender = $accountsById[$senderAccountId];
        $recipient = $accountsById[$recipientAccountId];

        if ($sender['account_status'] !== 'ACTIVE') {
            $pdo->rollBack();
            json_error("Sender account #{$senderAccountId} is {$sender['account_status']} and cannot send funds.", 422);
        }
        if ($recipient['account_status'] !== 'ACTIVE') {
            $pdo->rollBack();
            json_error("Recipient account #{$recipientAccountId} is {$recipient['account_status']} and cannot receive funds.", 422);
        }

        // Compliance check on sender customer
        $kyc = get_latest_kyc($pdo, (int) $sender['customer_id']);
        $kycStatus = $kyc['verification_status'] ?? 'PENDING';
        if ($kycStatus !== 'VERIFIED') {
            $pdo->rollBack();
            json_error(
                "Compliance hold: {$sender['full_name']} has KYC status '{$kycStatus}'. Verify customer compliance before transferring.",
                422
            );
        }

        if ($sender['currency_code'] === $recipient['currency_code']) {
            $pdo->rollBack();
            json_error(
                'Cross-currency transfers require different source and destination currencies per exchange_rates rules.',
                422
            );
        }

        // Lookup latest FX rate for this corridor
        $rateStmt = $pdo->prepare(
            'SELECT * FROM exchange_rates
             WHERE from_currency = ? AND to_currency = ?
             ORDER BY rate_timestamp DESC, rate_id DESC
             LIMIT 1'
        );
        $rateStmt->execute([$sender['currency_code'], $recipient['currency_code']]);
        $rateRow = $rateStmt->fetch();

        if (!$rateRow) {
            $pdo->rollBack();
            json_error(
                "No exchange rate configured for {$sender['currency_code']} → {$recipient['currency_code']}. Publish one in Exchange Rates first.",
                422
            );
        }

        $appliedRate = (float) $rateRow['rate_value'];
        $feeAmount = calculate_transfer_fee($sourceAmount, $sender['currency_code']);
        $destinationAmount = round($sourceAmount * $appliedRate, 2);
        $totalDebit = round($sourceAmount + $feeAmount, 2);

        if ($destinationAmount <= 0) {
            $pdo->rollBack();
            json_error('Converted destination amount is too small (must be > 0.00).', 422);
        }

        if ((float) $sender['balance'] < $totalDebit) {
            $pdo->rollBack();
            json_error(
                sprintf(
                    'Insufficient balance in %s account: need %s %.2f (amount %.2f + fee %.2f), available %.2f. Transaction rolled back.',
                    $sender['currency_code'],
                    $sender['currency_code'],
                    $totalDebit,
                    $sourceAmount,
                    $feeAmount,
                    (float) $sender['balance']
                ),
                422
            );
        }

        $now = date('Y-m-d H:i:s');
        $status = $executionMode === 'instant' ? 'COMPLETED' : 'PENDING';

        if ($executionMode === 'instant') {
            $debit = $pdo->prepare('UPDATE accounts SET balance = balance - ? WHERE account_id = ?');
            $debit->execute([$totalDebit, $senderAccountId]);

            $credit = $pdo->prepare('UPDATE accounts SET balance = balance + ? WHERE account_id = ?');
            $credit->execute([$destinationAmount, $recipientAccountId]);
        }

        $insTransfer = $pdo->prepare(
            'INSERT INTO transfers
             (sender_account_id, recipient_account_id, rate_id, source_currency, destination_currency,
              source_amount, applied_rate, destination_amount, fee_amount, status, idempotency_key, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insTransfer->execute([
            $senderAccountId,
            $recipientAccountId,
            (int) $rateRow['rate_id'],
            $sender['currency_code'],
            $recipient['currency_code'],
            $sourceAmount,
            $rateRow['rate_value'],
            $destinationAmount,
            $feeAmount,
            $status,
            $idempotencyKey,
            $now,
        ]);
        $transferId = (int) $pdo->lastInsertId();

        $insRec = $pdo->prepare(
            'INSERT INTO transaction_records (transfer_id, event_status, event_note, created_at)
             VALUES (?, ?, ?, ?)'
        );

        if ($executionMode === 'instant') {
            $insRec->execute([$transferId, 'PENDING', 'Request created & idempotency key locked', $now]);
            $insRec->execute([$transferId, 'PROCESSING', 'KYC & account balances verified', date('Y-m-d H:i:s', strtotime($now) + 1)]);
            $insRec->execute([$transferId, 'COMPLETED', 'Atomic debit & credit settled', date('Y-m-d H:i:s', strtotime($now) + 2)]);
        } else {
            $insRec->execute([$transferId, 'PENDING', 'Transfer staged and awaiting processing', $now]);
        }

        $pdo->commit();

        json_response([
            'ok'                => true,
            'idempotent_replay' => false,
            'transfer_id'       => $transferId,
            'status'            => $status,
            'message'           => $executionMode === 'instant'
                ? "Transfer #{$transferId} settled atomically ({$sender['currency_code']} {$sourceAmount} → {$recipient['currency_code']} {$destinationAmount})."
                : "Transfer #{$transferId} staged as PENDING.",
        ], 201);
    }

    if ($method === 'PATCH') {
        $data = read_json_body();
        $transferId = (int) ($data['transfer_id'] ?? 0);
        $nextStatus = strtoupper(trim((string) ($data['next_status'] ?? '')));
        $note = trim((string) ($data['note'] ?? ''));

        if ($transferId <= 0) {
            json_error('Valid transfer_id is required.', 422);
        }
        if (!in_array($nextStatus, ['PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'], true)) {
            json_error('Invalid next_status.', 422);
        }

        $pdo->beginTransaction();

        $tStmt = $pdo->prepare('SELECT * FROM transfers WHERE transfer_id = ? FOR UPDATE');
        $tStmt->execute([$transferId]);
        $transfer = $tStmt->fetch();

        if (!$transfer) {
            $pdo->rollBack();
            json_error('Transfer not found.', 404);
        }

        if (in_array($transfer['status'], ['COMPLETED', 'FAILED', 'CANCELLED'], true)) {
            $pdo->rollBack();
            json_error("Transfer #{$transferId} is already in terminal state '{$transfer['status']}'.", 422);
        }

        if ($nextStatus === 'COMPLETED') {
            $senderId = (int) $transfer['sender_account_id'];
            $recipientId = (int) $transfer['recipient_account_id'];
            $firstId = min($senderId, $recipientId);
            $secondId = max($senderId, $recipientId);

            $lockStmt = $pdo->prepare(
                'SELECT a.*, c.full_name
                 FROM accounts a
                 JOIN customers c ON a.customer_id = c.customer_id
                 WHERE a.account_id IN (?, ?)
                 ORDER BY a.account_id ASC
                 FOR UPDATE'
            );
            $lockStmt->execute([$firstId, $secondId]);
            $accMap = [];
            foreach ($lockStmt->fetchAll() as $row) {
                $accMap[(int) $row['account_id']] = $row;
            }

            $sender = $accMap[$senderId];
            $recipient = $accMap[$recipientId];

            if ($sender['account_status'] !== 'ACTIVE' || $recipient['account_status'] !== 'ACTIVE') {
                $pdo->rollBack();
                json_error('Both sender and recipient accounts must be ACTIVE to settle.', 422);
            }

            $kyc = get_latest_kyc($pdo, (int) $sender['customer_id']);
            $kycStatus = $kyc['verification_status'] ?? 'PENDING';
            if ($kycStatus !== 'VERIFIED') {
                $pdo->rollBack();
                json_error(
                    "Compliance hold: {$sender['full_name']} has KYC status '{$kycStatus}'. Verify customer compliance before settling.",
                    422
                );
            }

            $totalDebit = round((float) $transfer['source_amount'] + (float) $transfer['fee_amount'], 2);
            if ((float) $sender['balance'] < $totalDebit) {
                $pdo->rollBack();
                json_error('Insufficient sender balance to complete staged transfer.', 422);
            }

            $pdo->prepare('UPDATE accounts SET balance = balance - ? WHERE account_id = ?')
                ->execute([$totalDebit, $senderId]);
            $pdo->prepare('UPDATE accounts SET balance = balance + ? WHERE account_id = ?')
                ->execute([(float) $transfer['destination_amount'], $recipientId]);
        }

        $pdo->prepare('UPDATE transfers SET status = ? WHERE transfer_id = ?')
            ->execute([$nextStatus, $transferId]);

        $defaultNotes = [
            'PROCESSING' => 'Compliance & balance checks initiated',
            'COMPLETED'  => 'Transfer settled and balances updated',
            'FAILED'     => 'Marked failed during payment processing',
            'CANCELLED'  => 'Cancelled prior to settlement',
        ];
        $eventNote = $note !== '' ? $note : $defaultNotes[$nextStatus];

        $pdo->prepare(
            'INSERT INTO transaction_records (transfer_id, event_status, event_note, created_at)
             VALUES (?, ?, ?, ?)'
        )->execute([$transferId, $nextStatus, $eventNote, date('Y-m-d H:i:s')]);

        $pdo->commit();

        json_response([
            'ok'      => true,
            'message' => "Transfer #{$transferId} transitioned to {$nextStatus}.",
        ]);
    }

    json_error('Method not allowed.', 405);
} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    handle_pdo_error($e);
}
