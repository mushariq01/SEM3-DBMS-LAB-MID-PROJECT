<?php
declare(strict_types=1);

/**
 * Wise Fintech DBMS — Shared Database & HTTP Helpers
 * Connects via PDO to MySQL `wise_fintech_db` (XAMPP / MySQL 8.0).
 */

const DB_HOST = '127.0.0.1';
const DB_PORT = '3306';
const DB_NAME = 'wise_fintech_db';
const DB_USER = 'root';
const DB_PASS = '';

function get_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        DB_HOST,
        DB_PORT,
        DB_NAME
    );

    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);

    return $pdo;
}

function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400, array $extra = []): void
{
    json_response(array_merge([
        'ok'    => false,
        'error' => $message,
    ], $extra), $status);
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        json_error('Invalid JSON request payload.', 400);
    }
    return $decoded;
}

function handle_pdo_error(PDOException $e): void
{
    $msg = $e->getMessage();

    if (str_contains($msg, 'uq_customer_currency')) {
        json_error('This customer already holds a wallet in that currency.', 409);
    }
    if (str_contains($msg, 'email')) {
        json_error('A customer with this email address already exists.', 409);
    }
    if (str_contains($msg, 'idempotency_key')) {
        json_error('Duplicate idempotency key detected; transfer already exists.', 409);
    }
    if (str_contains($msg, 'chk_account_balance')) {
        json_error('Insufficient funds: account balance cannot drop below zero.', 422);
    }
    if (str_contains($msg, 'chk_different_accounts')) {
        json_error('Sender and recipient accounts must be different.', 422);
    }
    if (str_contains($msg, 'chk_different_currencies')) {
        json_error('Source and destination currencies must be different.', 422);
    }
    if (str_contains($msg, 'chk_rate_positive')) {
        json_error('Exchange rate must be greater than zero.', 422);
    }
    if (str_contains($msg, 'chk_transfer_amount')) {
        json_error('Transfer amounts must be positive and fee cannot be negative.', 422);
    }

    json_error('Database error: ' . $msg, 500);
}

function get_latest_kyc(PDO $pdo, int $customerId): ?array
{
    $stmt = $pdo->prepare(
        'SELECT verification_id, customer_id, verification_status, document_type, verified_at
         FROM compliance_verifications
         WHERE customer_id = ?
         ORDER BY verification_id DESC
         LIMIT 1'
    );
    $stmt->execute([$customerId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function calculate_transfer_fee(float $sourceAmount, string $sourceCurrency): float
{
    // Transparent Wise-style tiered low fee: ~1.5% with currency-appropriate minimum
    $minByCurrency = [
        'PKR' => 100.00,
        'USD' => 1.00,
        'GBP' => 1.00,
        'EUR' => 1.00,
    ];
    $minFee = $minByCurrency[$sourceCurrency] ?? 1.00;
    return round(max($minFee, $sourceAmount * 0.015), 2);
}
