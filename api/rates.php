<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

try {
    $pdo = get_db();
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        $allRates = $pdo->query(
            'SELECT * FROM exchange_rates ORDER BY rate_timestamp DESC, rate_id DESC'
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
            'ok'     => true,
            'latest' => $latestRates,
            'rates'  => $allRates,
        ]);
    }

    if ($method === 'POST') {
        $data = read_json_body();
        $from = strtoupper(trim((string) ($data['from_currency'] ?? '')));
        $to = strtoupper(trim((string) ($data['to_currency'] ?? '')));
        $rate = (float) ($data['rate_value'] ?? 0);

        if (!preg_match('/^[A-Z]{3}$/', $from) || !preg_match('/^[A-Z]{3}$/', $to)) {
            json_error('Currencies must be 3-letter ISO codes (e.g. USD, EUR).', 422);
        }
        if ($from === $to) {
            json_error('Source and destination currencies must be different.', 422);
        }
        if ($rate <= 0) {
            json_error('Exchange rate must be greater than zero.', 422);
        }

        $now = date('Y-m-d H:i:s');
        $ins = $pdo->prepare(
            'INSERT INTO exchange_rates (from_currency, to_currency, rate_value, rate_timestamp)
             VALUES (?, ?, ?, ?)'
        );
        $ins->execute([$from, $to, number_format($rate, 8, '.', ''), $now]);

        json_response([
            'ok'      => true,
            'rate_id' => (int) $pdo->lastInsertId(),
            'message' => "Published rate {$from} → {$to} @ " . number_format($rate, 6),
        ], 201);
    }

    json_error('Method not allowed.', 405);
} catch (PDOException $e) {
    handle_pdo_error($e);
}
