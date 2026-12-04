<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        json_error('Method not allowed.', 405);
    }

    $pdo = get_db();

    $volumeByStatus = $pdo->query(
        "SELECT
            status,
            COUNT(*) AS transfer_count,
            SUM(source_amount) AS total_source_amount,
            SUM(fee_amount) AS total_fees
         FROM transfers
         GROUP BY status
         ORDER BY transfer_count DESC"
    )->fetchAll();

    $corridors = $pdo->query(
        "SELECT
            source_currency,
            destination_currency,
            COUNT(*) AS total_count,
            SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_count,
            SUM(CASE WHEN status = 'COMPLETED' THEN source_amount ELSE 0 END) AS completed_source_volume,
            SUM(CASE WHEN status = 'COMPLETED' THEN destination_amount ELSE 0 END) AS completed_dest_volume,
            SUM(CASE WHEN status = 'COMPLETED' THEN fee_amount ELSE 0 END) AS completed_fees,
            AVG(applied_rate) AS avg_rate
         FROM transfers
         GROUP BY source_currency, destination_currency
         ORDER BY total_count DESC, source_currency ASC"
    )->fetchAll();

    $failedTransactions = $pdo->query(
        "SELECT
            t.transfer_id,
            t.source_currency,
            t.destination_currency,
            t.source_amount,
            t.destination_amount,
            t.fee_amount,
            t.status,
            t.idempotency_key,
            t.created_at,
            sc.full_name AS sender_name,
            rc.full_name AS recipient_name,
            (SELECT tr.event_note
             FROM transaction_records tr
             WHERE tr.transfer_id = t.transfer_id AND tr.event_status IN ('FAILED', 'CANCELLED')
             ORDER BY tr.record_id DESC
             LIMIT 1) AS failure_note
         FROM transfers t
         JOIN accounts sa ON t.sender_account_id = sa.account_id
         JOIN customers sc ON sa.customer_id = sc.customer_id
         JOIN accounts ra ON t.recipient_account_id = ra.account_id
         JOIN customers rc ON ra.customer_id = rc.customer_id
         WHERE t.status IN ('FAILED', 'CANCELLED')
         ORDER BY t.created_at DESC"
    )->fetchAll();

    $customerActivity = $pdo->query(
        "SELECT
            c.customer_id,
            c.full_name,
            c.country,
            COALESCE(
                (SELECT cv.verification_status
                 FROM compliance_verifications cv
                 WHERE cv.customer_id = c.customer_id
                 ORDER BY cv.verification_id DESC
                 LIMIT 1),
                'PENDING'
            ) AS kyc_status,
            (SELECT COUNT(*) FROM accounts a WHERE a.customer_id = c.customer_id) AS wallet_count,
            (SELECT COUNT(*)
             FROM transfers t
             JOIN accounts sa ON t.sender_account_id = sa.account_id
             WHERE sa.customer_id = c.customer_id) AS sent_count,
            (SELECT COUNT(*)
             FROM transfers t
             JOIN accounts ra ON t.recipient_account_id = ra.account_id
             WHERE ra.customer_id = c.customer_id) AS received_count,
            (SELECT MAX(t.created_at)
             FROM transfers t
             JOIN accounts sa ON t.sender_account_id = sa.account_id
             JOIN accounts ra ON t.recipient_account_id = ra.account_id
             WHERE sa.customer_id = c.customer_id OR ra.customer_id = c.customer_id) AS last_activity
         FROM customers c
         ORDER BY (sent_count + received_count) DESC, c.customer_id ASC"
    )->fetchAll();

    json_response([
        'ok'                  => true,
        'volume_by_status'    => $volumeByStatus,
        'corridors'           => $corridors,
        'failed_transactions' => $failedTransactions,
        'customer_activity'   => $customerActivity,
    ]);
} catch (PDOException $e) {
    handle_pdo_error($e);
}
