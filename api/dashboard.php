<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        json_error('Method not allowed.', 405);
    }

    $pdo = get_db();

    $customerStats = $pdo->query(
        "SELECT
            COUNT(*) AS total_customers,
            SUM(CASE WHEN latest_kyc = 'VERIFIED' THEN 1 ELSE 0 END) AS verified_customers,
            SUM(CASE WHEN latest_kyc = 'PENDING' THEN 1 ELSE 0 END) AS pending_kyc,
            SUM(CASE WHEN latest_kyc = 'REJECTED' THEN 1 ELSE 0 END) AS rejected_kyc
         FROM (
            SELECT c.customer_id,
                   (SELECT cv.verification_status
                    FROM compliance_verifications cv
                    WHERE cv.customer_id = c.customer_id
                    ORDER BY cv.verification_id DESC
                    LIMIT 1) AS latest_kyc
            FROM customers c
         ) sub"
    )->fetch();

    $accountStats = $pdo->query(
        "SELECT
            COUNT(*) AS total_accounts,
            SUM(CASE WHEN account_status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_accounts,
            SUM(CASE WHEN account_status = 'FROZEN' THEN 1 ELSE 0 END) AS frozen_accounts
         FROM accounts"
    )->fetch();

    $transferStats = $pdo->query(
        "SELECT
            COUNT(*) AS total_transfers,
            SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_transfers,
            SUM(CASE WHEN status IN ('PENDING','PROCESSING') THEN 1 ELSE 0 END) AS in_flight_transfers,
            SUM(CASE WHEN status IN ('FAILED','CANCELLED') THEN 1 ELSE 0 END) AS failed_transfers
         FROM transfers"
    )->fetch();

    $balancesByCurrency = $pdo->query(
        "SELECT
            currency_code,
            COUNT(*) AS wallet_count,
            SUM(balance) AS total_balance
         FROM accounts
         WHERE account_status = 'ACTIVE'
         GROUP BY currency_code
         ORDER BY currency_code ASC"
    )->fetchAll();

    $statusBreakdown = $pdo->query(
        "SELECT status, COUNT(*) AS total
         FROM transfers
         GROUP BY status
         ORDER BY total DESC"
    )->fetchAll();

    $recentTransfers = $pdo->query(
        "SELECT
            t.transfer_id,
            t.source_currency,
            t.destination_currency,
            t.source_amount,
            t.applied_rate,
            t.destination_amount,
            t.fee_amount,
            t.status,
            t.idempotency_key,
            t.created_at,
            sc.full_name AS sender_name,
            rc.full_name AS recipient_name
         FROM transfers t
         JOIN accounts sa ON t.sender_account_id = sa.account_id
         JOIN customers sc ON sa.customer_id = sc.customer_id
         JOIN accounts ra ON t.recipient_account_id = ra.account_id
         JOIN customers rc ON ra.customer_id = rc.customer_id
         ORDER BY t.created_at DESC, t.transfer_id DESC
         LIMIT 6"
    )->fetchAll();

    $latestRates = $pdo->query(
        "SELECT er.*
         FROM exchange_rates er
         INNER JOIN (
             SELECT from_currency, to_currency, MAX(rate_id) AS max_id
             FROM exchange_rates
             GROUP BY from_currency, to_currency
         ) latest ON er.rate_id = latest.max_id
         ORDER BY er.from_currency, er.to_currency"
    )->fetchAll();

    json_response([
        'ok'                   => true,
        'summary'              => [
            'customers' => $customerStats,
            'accounts'  => $accountStats,
            'transfers' => $transferStats,
        ],
        'balances_by_currency' => $balancesByCurrency,
        'status_breakdown'     => $statusBreakdown,
        'recent_transfers'     => $recentTransfers,
        'latest_rates'         => $latestRates,
    ]);
} catch (PDOException $e) {
    handle_pdo_error($e);
}
