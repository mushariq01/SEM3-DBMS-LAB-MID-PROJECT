<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

try {
    $pdo = get_db();
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        $where = [];
        $params = [];

        if (!empty($_GET['customer_id'])) {
            $where[] = 'a.customer_id = ?';
            $params[] = (int) $_GET['customer_id'];
        }
        if (!empty($_GET['currency'])) {
            $where[] = 'a.currency_code = ?';
            $params[] = strtoupper(trim((string) $_GET['currency']));
        }
        if (!empty($_GET['status'])) {
            $where[] = 'a.account_status = ?';
            $params[] = strtoupper(trim((string) $_GET['status']));
        }

        $sql = "SELECT
                    a.account_id,
                    a.customer_id,
                    a.currency_code,
                    a.balance,
                    a.account_status,
                    c.full_name,
                    c.email,
                    c.country,
                    COALESCE(
                        (SELECT cv.verification_status
                         FROM compliance_verifications cv
                         WHERE cv.customer_id = c.customer_id
                         ORDER BY cv.verification_id DESC
                         LIMIT 1),
                        'PENDING'
                    ) AS kyc_status
                FROM accounts a
                JOIN customers c ON a.customer_id = c.customer_id";

        if ($where) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY a.account_id ASC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        json_response([
            'ok'       => true,
            'accounts' => $stmt->fetchAll(),
        ]);
    }

    if ($method === 'POST') {
        $data = read_json_body();
        $customerId = (int) ($data['customer_id'] ?? 0);
        $currency = strtoupper(trim((string) ($data['currency_code'] ?? '')));
        $balance = (float) ($data['balance'] ?? 0);
        $status = strtoupper(trim((string) ($data['account_status'] ?? 'ACTIVE')));

        if ($customerId <= 0) {
            json_error('Please select a valid customer.', 422);
        }
        if (!preg_match('/^[A-Z]{3}$/', $currency)) {
            json_error('Currency code must be a 3-letter ISO code (e.g. USD, GBP, EUR, PKR).', 422);
        }
        if ($balance < 0) {
            json_error('Opening balance cannot be negative.', 422);
        }
        if (!in_array($status, ['ACTIVE', 'FROZEN', 'CLOSED'], true)) {
            json_error('Account status must be ACTIVE, FROZEN, or CLOSED.', 422);
        }

        $custStmt = $pdo->prepare('SELECT customer_id FROM customers WHERE customer_id = ?');
        $custStmt->execute([$customerId]);
        if (!$custStmt->fetch()) {
            json_error('Customer not found.', 404);
        }

        $ins = $pdo->prepare(
            'INSERT INTO accounts (customer_id, currency_code, balance, account_status)
             VALUES (?, ?, ?, ?)'
        );
        $ins->execute([$customerId, $currency, round($balance, 2), $status]);

        json_response([
            'ok'         => true,
            'account_id' => (int) $pdo->lastInsertId(),
            'message'    => "{$currency} wallet opened successfully.",
        ], 201);
    }

    if ($method === 'PATCH') {
        $data = read_json_body();
        $accountId = (int) ($data['account_id'] ?? 0);
        $action = (string) ($data['action'] ?? '');

        if ($accountId <= 0) {
            json_error('Valid account_id is required.', 422);
        }

        if ($action === 'deposit') {
            $amount = (float) ($data['amount'] ?? 0);
            if ($amount <= 0) {
                json_error('Deposit amount must be greater than zero.', 422);
            }

            $pdo->beginTransaction();
            $lock = $pdo->prepare('SELECT * FROM accounts WHERE account_id = ? FOR UPDATE');
            $lock->execute([$accountId]);
            $acc = $lock->fetch();
            if (!$acc) {
                $pdo->rollBack();
                json_error('Account not found.', 404);
            }
            if ($acc['account_status'] !== 'ACTIVE') {
                $pdo->rollBack();
                json_error("Cannot deposit into a {$acc['account_status']} account.", 422);
            }

            $upd = $pdo->prepare('UPDATE accounts SET balance = balance + ? WHERE account_id = ?');
            $upd->execute([round($amount, 2), $accountId]);
            $pdo->commit();

            $newBalance = round((float) $acc['balance'] + round($amount, 2), 2);
            json_response([
                'ok'          => true,
                'new_balance' => $newBalance,
                'message'     => "Deposited {$acc['currency_code']} " . number_format($amount, 2) . '.',
            ]);
        }

        if ($action === 'status') {
            $newStatus = strtoupper(trim((string) ($data['account_status'] ?? '')));
            if (!in_array($newStatus, ['ACTIVE', 'FROZEN', 'CLOSED'], true)) {
                json_error('Account status must be ACTIVE, FROZEN, or CLOSED.', 422);
            }

            $upd = $pdo->prepare('UPDATE accounts SET account_status = ? WHERE account_id = ?');
            $upd->execute([$newStatus, $accountId]);
            if ($upd->rowCount() === 0) {
                $chk = $pdo->prepare('SELECT account_id FROM accounts WHERE account_id = ?');
                $chk->execute([$accountId]);
                if (!$chk->fetch()) {
                    json_error('Account not found.', 404);
                }
            }

            json_response([
                'ok'      => true,
                'message' => "Account status updated to {$newStatus}.",
            ]);
        }

        json_error('Unknown account action.', 400);
    }

    json_error('Method not allowed.', 405);
} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    handle_pdo_error($e);
}
