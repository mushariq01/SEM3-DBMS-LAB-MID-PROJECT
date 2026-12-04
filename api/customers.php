<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

try {
    $pdo = get_db();
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        if (isset($_GET['id'])) {
            $customerId = (int) $_GET['id'];
            if ($customerId <= 0) {
                json_error('Invalid customer ID.', 400);
            }

            $stmt = $pdo->prepare('SELECT * FROM customers WHERE customer_id = ?');
            $stmt->execute([$customerId]);
            $customer = $stmt->fetch();
            if (!$customer) {
                json_error('Customer not found.', 404);
            }

            $accStmt = $pdo->prepare(
                'SELECT * FROM accounts WHERE customer_id = ? ORDER BY currency_code ASC'
            );
            $accStmt->execute([$customerId]);
            $accounts = $accStmt->fetchAll();

            $kycStmt = $pdo->prepare(
                'SELECT * FROM compliance_verifications WHERE customer_id = ? ORDER BY verification_id DESC'
            );
            $kycStmt->execute([$customerId]);
            $verifications = $kycStmt->fetchAll();

            $txStmt = $pdo->prepare(
                "SELECT
                    t.*,
                    sa.customer_id AS sender_customer_id,
                    sc.full_name AS sender_name,
                    ra.customer_id AS recipient_customer_id,
                    rc.full_name AS recipient_name,
                    CASE
                        WHEN sa.customer_id = ? THEN 'OUTBOUND'
                        ELSE 'INBOUND'
                    END AS direction
                 FROM transfers t
                 JOIN accounts sa ON t.sender_account_id = sa.account_id
                 JOIN customers sc ON sa.customer_id = sc.customer_id
                 JOIN accounts ra ON t.recipient_account_id = ra.account_id
                 JOIN customers rc ON ra.customer_id = rc.customer_id
                 WHERE sa.customer_id = ? OR ra.customer_id = ?
                 ORDER BY t.created_at DESC, t.transfer_id DESC"
            );
            $txStmt->execute([$customerId, $customerId, $customerId]);
            $transfers = $txStmt->fetchAll();

            json_response([
                'ok'            => true,
                'customer'      => $customer,
                'accounts'      => $accounts,
                'verifications' => $verifications,
                'transfers'     => $transfers,
            ]);
        }

        $customers = $pdo->query(
            "SELECT
                c.customer_id,
                c.full_name,
                c.email,
                c.country,
                c.created_at,
                (SELECT COUNT(*) FROM accounts a WHERE a.customer_id = c.customer_id) AS account_count,
                (SELECT GROUP_CONCAT(CONCAT(a.currency_code, ':', a.balance) ORDER BY a.currency_code SEPARATOR '|')
                 FROM accounts a WHERE a.customer_id = c.customer_id) AS wallet_summary,
                (SELECT cv.verification_id FROM compliance_verifications cv WHERE cv.customer_id = c.customer_id ORDER BY cv.verification_id DESC LIMIT 1) AS verification_id,
                (SELECT cv.verification_status FROM compliance_verifications cv WHERE cv.customer_id = c.customer_id ORDER BY cv.verification_id DESC LIMIT 1) AS verification_status,
                (SELECT cv.document_type FROM compliance_verifications cv WHERE cv.customer_id = c.customer_id ORDER BY cv.verification_id DESC LIMIT 1) AS document_type,
                (SELECT cv.verified_at FROM compliance_verifications cv WHERE cv.customer_id = c.customer_id ORDER BY cv.verification_id DESC LIMIT 1) AS verified_at,
                (SELECT COUNT(*)
                 FROM transfers t
                 JOIN accounts sa ON t.sender_account_id = sa.account_id
                 JOIN accounts ra ON t.recipient_account_id = ra.account_id
                 WHERE sa.customer_id = c.customer_id OR ra.customer_id = c.customer_id) AS transfer_count
             FROM customers c
             ORDER BY c.customer_id ASC"
        )->fetchAll();

        json_response([
            'ok'        => true,
            'customers' => $customers,
        ]);
    }

    if ($method === 'POST') {
        $data = read_json_body();
        $fullName = trim((string) ($data['full_name'] ?? ''));
        $email = trim((string) ($data['email'] ?? ''));
        $country = trim((string) ($data['country'] ?? ''));
        $docType = strtoupper(trim((string) ($data['document_type'] ?? 'PASSPORT')));
        $kycStatus = strtoupper(trim((string) ($data['verification_status'] ?? 'PENDING')));

        if ($fullName === '' || $email === '' || $country === '') {
            json_error('Full name, email, and country are required.', 422);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            json_error('Please enter a valid email address.', 422);
        }
        if (!in_array($kycStatus, ['PENDING', 'VERIFIED', 'REJECTED'], true)) {
            json_error('Invalid verification status.', 422);
        }

        $pdo->beginTransaction();
        $stmt = $pdo->prepare(
            'INSERT INTO customers (full_name, email, country) VALUES (?, ?, ?)'
        );
        $stmt->execute([$fullName, $email, $country]);
        $customerId = (int) $pdo->lastInsertId();

        $verifiedAt = $kycStatus === 'VERIFIED' ? date('Y-m-d H:i:s') : null;
        $kycStmt = $pdo->prepare(
            'INSERT INTO compliance_verifications (customer_id, verification_status, document_type, verified_at)
             VALUES (?, ?, ?, ?)'
        );
        $kycStmt->execute([$customerId, $kycStatus, $docType, $verifiedAt]);
        $pdo->commit();

        json_response([
            'ok'          => true,
            'customer_id' => $customerId,
            'message'     => 'Customer profile and compliance record created.',
        ], 201);
    }

    if ($method === 'PATCH') {
        $data = read_json_body();
        $customerId = (int) ($data['customer_id'] ?? 0);
        $status = strtoupper(trim((string) ($data['verification_status'] ?? '')));
        $docType = strtoupper(trim((string) ($data['document_type'] ?? 'PASSPORT')));

        if ($customerId <= 0) {
            json_error('Valid customer_id is required.', 422);
        }
        if (!in_array($status, ['PENDING', 'VERIFIED', 'REJECTED'], true)) {
            json_error('verification_status must be PENDING, VERIFIED, or REJECTED.', 422);
        }
        if ($docType === '') {
            $docType = 'PASSPORT';
        }

        $existsStmt = $pdo->prepare('SELECT customer_id FROM customers WHERE customer_id = ?');
        $existsStmt->execute([$customerId]);
        if (!$existsStmt->fetch()) {
            json_error('Customer not found.', 404);
        }

        $verifiedAt = $status === 'VERIFIED' ? date('Y-m-d H:i:s') : null;
        $latest = get_latest_kyc($pdo, $customerId);

        if ($latest && empty($data['log_new'])) {
            $upd = $pdo->prepare(
                'UPDATE compliance_verifications
                 SET verification_status = ?, document_type = ?, verified_at = ?
                 WHERE verification_id = ?'
            );
            $upd->execute([$status, $docType, $verifiedAt, $latest['verification_id']]);
        } else {
            $ins = $pdo->prepare(
                'INSERT INTO compliance_verifications (customer_id, verification_status, document_type, verified_at)
                 VALUES (?, ?, ?, ?)'
            );
            $ins->execute([$customerId, $status, $docType, $verifiedAt]);
        }

        json_response([
            'ok'      => true,
            'message' => "Compliance status updated to {$status}.",
        ]);
    }

    json_error('Method not allowed.', 405);
} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    handle_pdo_error($e);
}
