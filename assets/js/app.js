(() => {
  'use strict';

  const VIEWS = {
    overview: {
      title: 'Overview',
      subtitle: 'Case study guide, live balances, and recent cross-border activity',
    },
    send: {
      title: 'Send Money',
      subtitle: 'Atomic cross-border transfer with locked FX rate and idempotency key',
    },
    accounts: {
      title: 'Wallets',
      subtitle: 'Multi-currency customer accounts, deposits, and status controls',
    },
    transfers: {
      title: 'Transfers',
      subtitle: 'Payment ledger, status transitions, and event timeline history',
    },
    customers: {
      title: 'Customers & KYC',
      subtitle: 'Customer profiles, compliance verification, and account activity',
    },
    rates: {
      title: 'Exchange Rates',
      subtitle: 'Live currency converter and timestamped FX rate snapshots',
    },
    reports: {
      title: 'Reports',
      subtitle: 'Status breakdown, corridor volumes, failed audits, and customer activity',
    },
  };

  const state = {
    staticMode: false,
    dashboard: null,
    accounts: [],
    customers: [],
    rates: [],
    latestRates: [],
    transfers: [],
    reports: null,
    txFilter: 'ALL',
    lastIdempotencyKey: '',
  };

  // Fallback dataset matching wise_fintech_db.sql when hosted statically (e.g. GitHub Pages)
  const demoDb = {
    customers: [
      { customer_id: 1, full_name: 'Ali Khan', email: 'ali@example.test', country: 'Pakistan', created_at: '2026-10-15 23:37:16' },
      { customer_id: 2, full_name: 'Sara Ahmed', email: 'sara@example.test', country: 'United Kingdom', created_at: '2026-10-15 23:37:16' },
      { customer_id: 3, full_name: 'Hamza Malik', email: 'hamza@example.test', country: 'Germany', created_at: '2026-10-15 23:37:16' },
      { customer_id: 4, full_name: 'Ayesha Noor', email: 'ayesha@example.test', country: 'Pakistan', created_at: '2026-10-15 23:37:16' },
      { customer_id: 5, full_name: 'Bilal Raza', email: 'bilal@example.test', country: 'United States', created_at: '2026-10-15 23:37:16' },
    ],
    accounts: [
      { account_id: 1, customer_id: 1, currency_code: 'USD', balance: 1500.00, account_status: 'ACTIVE' },
      { account_id: 2, customer_id: 2, currency_code: 'GBP', balance: 1200.00, account_status: 'ACTIVE' },
      { account_id: 3, customer_id: 3, currency_code: 'EUR', balance: 850.00, account_status: 'ACTIVE' },
      { account_id: 4, customer_id: 4, currency_code: 'PKR', balance: 125000.00, account_status: 'ACTIVE' },
      { account_id: 5, customer_id: 5, currency_code: 'USD', balance: 3000.00, account_status: 'ACTIVE' },
      { account_id: 6, customer_id: 2, currency_code: 'EUR', balance: 450.00, account_status: 'ACTIVE' },
      { account_id: 7, customer_id: 3, currency_code: 'GBP', balance: 600.00, account_status: 'ACTIVE' },
      { account_id: 8, customer_id: 1, currency_code: 'PKR', balance: 90000.00, account_status: 'ACTIVE' },
    ],
    verifications: [
      { verification_id: 1, customer_id: 1, verification_status: 'VERIFIED', document_type: 'PASSPORT', verified_at: '2026-09-25 10:00:00' },
      { verification_id: 2, customer_id: 2, verification_status: 'VERIFIED', document_type: 'PASSPORT', verified_at: '2026-09-26 10:00:00' },
      { verification_id: 3, customer_id: 3, verification_status: 'PENDING', document_type: 'NATIONAL_ID', verified_at: null },
      { verification_id: 4, customer_id: 4, verification_status: 'VERIFIED', document_type: 'NATIONAL_ID', verified_at: '2026-09-27 10:00:00' },
      { verification_id: 5, customer_id: 5, verification_status: 'REJECTED', document_type: 'PASSPORT', verified_at: null },
    ],
    rates: [
      { rate_id: 1, from_currency: 'USD', to_currency: 'GBP', rate_value: 0.78, rate_timestamp: '2026-10-01 09:00:00' },
      { rate_id: 2, from_currency: 'USD', to_currency: 'EUR', rate_value: 0.92, rate_timestamp: '2026-10-01 09:05:00' },
      { rate_id: 3, from_currency: 'GBP', to_currency: 'PKR', rate_value: 365.0, rate_timestamp: '2026-10-01 09:10:00' },
      { rate_id: 4, from_currency: 'EUR', to_currency: 'PKR', rate_value: 305.0, rate_timestamp: '2026-10-01 09:15:00' },
      { rate_id: 5, from_currency: 'PKR', to_currency: 'USD', rate_value: 0.00355, rate_timestamp: '2026-10-01 09:20:00' },
    ],
    transfers: [
      { transfer_id: 1, sender_account_id: 1, recipient_account_id: 2, rate_id: 1, source_currency: 'USD', destination_currency: 'GBP', source_amount: 100.00, applied_rate: 0.78, destination_amount: 78.00, fee_amount: 2.00, status: 'COMPLETED', idempotency_key: 'wise-demo-001', created_at: '2026-10-02 10:00:00' },
      { transfer_id: 2, sender_account_id: 5, recipient_account_id: 6, rate_id: 2, source_currency: 'USD', destination_currency: 'EUR', source_amount: 200.00, applied_rate: 0.92, destination_amount: 184.00, fee_amount: 4.00, status: 'PENDING', idempotency_key: 'wise-demo-002', created_at: '2026-10-02 11:00:00' },
      { transfer_id: 3, sender_account_id: 7, recipient_account_id: 4, rate_id: 3, source_currency: 'GBP', destination_currency: 'PKR', source_amount: 50.00, applied_rate: 365.0, destination_amount: 18250.00, fee_amount: 1.50, status: 'FAILED', idempotency_key: 'wise-demo-003', created_at: '2026-10-03 12:00:00' },
      { transfer_id: 4, sender_account_id: 3, recipient_account_id: 8, rate_id: 4, source_currency: 'EUR', destination_currency: 'PKR', source_amount: 80.00, applied_rate: 305.0, destination_amount: 24400.00, fee_amount: 2.50, status: 'COMPLETED', idempotency_key: 'wise-demo-004', created_at: '2026-10-03 13:00:00' },
      { transfer_id: 5, sender_account_id: 4, recipient_account_id: 1, rate_id: 5, source_currency: 'PKR', destination_currency: 'USD', source_amount: 20000.00, applied_rate: 0.00355, destination_amount: 71.00, fee_amount: 200.00, status: 'COMPLETED', idempotency_key: 'wise-demo-005', created_at: '2026-10-04 14:00:00' },
      { transfer_id: 6, sender_account_id: 1, recipient_account_id: 6, rate_id: 2, source_currency: 'USD', destination_currency: 'EUR', source_amount: 65.00, applied_rate: 0.92, destination_amount: 59.80, fee_amount: 1.00, status: 'FAILED', idempotency_key: 'wise-demo-006', created_at: '2026-10-04 15:00:00' },
      { transfer_id: 7, sender_account_id: 7, recipient_account_id: 8, rate_id: 3, source_currency: 'GBP', destination_currency: 'PKR', source_amount: 40.00, applied_rate: 365.0, destination_amount: 14600.00, fee_amount: 1.00, status: 'COMPLETED', idempotency_key: 'wise-demo-007', created_at: '2026-10-05 16:00:00' },
    ],
    records: [
      { record_id: 1, transfer_id: 1, event_status: 'PENDING', event_note: 'Request created', created_at: '2026-10-02 10:00:00' },
      { record_id: 2, transfer_id: 1, event_status: 'PROCESSING', event_note: 'Checks passed', created_at: '2026-10-02 10:01:00' },
      { record_id: 3, transfer_id: 1, event_status: 'COMPLETED', event_note: 'Transfer marked complete', created_at: '2026-10-02 10:02:00' },
      { record_id: 4, transfer_id: 2, event_status: 'PENDING', event_note: 'Awaiting processing', created_at: '2026-10-02 11:00:00' },
      { record_id: 5, transfer_id: 3, event_status: 'PENDING', event_note: 'Request created', created_at: '2026-10-03 12:00:00' },
      { record_id: 6, transfer_id: 3, event_status: 'FAILED', event_note: 'Illustrative payment failure', created_at: '2026-10-03 12:01:00' },
      { record_id: 7, transfer_id: 4, event_status: 'COMPLETED', event_note: 'Transfer marked complete', created_at: '2026-10-03 13:05:00' },
      { record_id: 8, transfer_id: 5, event_status: 'COMPLETED', event_note: 'Transfer marked complete', created_at: '2026-10-04 14:05:00' },
      { record_id: 9, transfer_id: 6, event_status: 'PENDING', event_note: 'Request created', created_at: '2026-10-04 15:00:00' },
      { record_id: 10, transfer_id: 6, event_status: 'FAILED', event_note: 'Illustrative validation failure', created_at: '2026-10-04 15:01:00' },
      { record_id: 11, transfer_id: 7, event_status: 'PROCESSING', event_note: 'Checks passed', created_at: '2026-10-05 16:01:00' },
      { record_id: 12, transfer_id: 7, event_status: 'COMPLETED', event_note: 'Transfer marked complete', created_at: '2026-10-05 16:02:00' },
    ],
  };

  function nowSql() {
    return new Date().toISOString().slice(0, 19).replace('T', ' ');
  }

  function demoLatestKyc(customerId) {
    const matches = demoDb.verifications.filter((v) => v.customer_id === customerId);
    return matches[matches.length - 1] || null;
  }

  function demoLatestRates() {
    const map = {};
    demoDb.rates.forEach((r) => {
      map[`${r.from_currency}->${r.to_currency}`] = r;
    });
    return Object.values(map).sort((a, b) => a.from_currency.localeCompare(b.from_currency));
  }

  function demoEnrichedTransfers() {
    return demoDb.transfers
      .map((t) => {
        const sa = demoDb.accounts.find((a) => a.account_id === t.sender_account_id);
        const ra = demoDb.accounts.find((a) => a.account_id === t.recipient_account_id);
        const sc = demoDb.customers.find((c) => c.customer_id === sa.customer_id);
        const rc = demoDb.customers.find((c) => c.customer_id === ra.customer_id);
        return {
          ...t,
          sender_name: sc.full_name,
          sender_country: sc.country,
          recipient_name: rc.full_name,
          recipient_country: rc.country,
          event_count: demoDb.records.filter((r) => r.transfer_id === t.transfer_id).length,
        };
      })
      .sort((a, b) => b.transfer_id - a.transfer_id);
  }

  function demoApi(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : {};
    const [route, queryStr] = path.split('?');
    const params = new URLSearchParams(queryStr || '');

    if (route === 'dashboard.php') {
      const kycList = demoDb.customers.map((c) => demoLatestKyc(c.customer_id)?.verification_status || 'PENDING');
      const balMap = {};
      demoDb.accounts.filter((a) => a.account_status === 'ACTIVE').forEach((a) => {
        if (!balMap[a.currency_code]) balMap[a.currency_code] = { currency_code: a.currency_code, wallet_count: 0, total_balance: 0 };
        balMap[a.currency_code].wallet_count += 1;
        balMap[a.currency_code].total_balance += a.balance;
      });
      return {
        ok: true,
        summary: {
          customers: {
            total_customers: demoDb.customers.length,
            verified_customers: kycList.filter((s) => s === 'VERIFIED').length,
            pending_kyc: kycList.filter((s) => s === 'PENDING').length,
            rejected_kyc: kycList.filter((s) => s === 'REJECTED').length,
          },
          accounts: {
            total_accounts: demoDb.accounts.length,
            active_accounts: demoDb.accounts.filter((a) => a.account_status === 'ACTIVE').length,
            frozen_accounts: demoDb.accounts.filter((a) => a.account_status === 'FROZEN').length,
          },
          transfers: {
            total_transfers: demoDb.transfers.length,
            completed_transfers: demoDb.transfers.filter((t) => t.status === 'COMPLETED').length,
            in_flight_transfers: demoDb.transfers.filter((t) => t.status === 'PENDING' || t.status === 'PROCESSING').length,
            failed_transfers: demoDb.transfers.filter((t) => t.status === 'FAILED' || t.status === 'CANCELLED').length,
          },
        },
        balances_by_currency: Object.values(balMap).sort((a, b) => a.currency_code.localeCompare(b.currency_code)),
        recent_transfers: demoEnrichedTransfers().slice(0, 6),
        latest_rates: demoLatestRates(),
      };
    }

    if (route === 'accounts.php') {
      if (method === 'GET') {
        const accounts = demoDb.accounts.map((a) => {
          const c = demoDb.customers.find((x) => x.customer_id === a.customer_id);
          return { ...a, full_name: c.full_name, email: c.email, country: c.country, kyc_status: demoLatestKyc(c.customer_id)?.verification_status || 'PENDING' };
        });
        return { ok: true, accounts };
      }
      if (method === 'POST') {
        const cur = String(body.currency_code || '').toUpperCase().trim();
        if (!/^[A-Z]{3}$/.test(cur)) throw new Error('Currency code must be 3 letters.');
        if (demoDb.accounts.some((a) => a.customer_id === body.customer_id && a.currency_code === cur)) {
          throw new Error('This customer already holds a wallet in that currency.');
        }
        const id = Math.max(0, ...demoDb.accounts.map((a) => a.account_id)) + 1;
        demoDb.accounts.push({ account_id: id, customer_id: body.customer_id, currency_code: cur, balance: Number(body.balance || 0), account_status: 'ACTIVE' });
        return { ok: true, account_id: id, message: `${cur} wallet opened successfully.` };
      }
      if (method === 'PATCH') {
        const acc = demoDb.accounts.find((a) => a.account_id === body.account_id);
        if (!acc) throw new Error('Account not found.');
        if (body.action === 'deposit') {
          if (acc.account_status !== 'ACTIVE') throw new Error(`Cannot deposit into a ${acc.account_status} account.`);
          acc.balance = Math.round((acc.balance + Number(body.amount)) * 100) / 100;
          return { ok: true, message: `Deposited ${acc.currency_code} ${Number(body.amount).toFixed(2)}.` };
        }
        if (body.action === 'status') {
          acc.account_status = body.account_status;
          return { ok: true, message: `Account status updated to ${acc.account_status}.` };
        }
      }
    }

    if (route === 'customers.php') {
      if (method === 'GET') {
        if (params.get('id')) {
          const cid = Number(params.get('id'));
          const customer = demoDb.customers.find((c) => c.customer_id === cid);
          const accounts = demoDb.accounts.filter((a) => a.customer_id === cid);
          const transfers = demoEnrichedTransfers().filter((t) => {
            const sa = demoDb.accounts.find((a) => a.account_id === t.sender_account_id);
            const ra = demoDb.accounts.find((a) => a.account_id === t.recipient_account_id);
            return sa.customer_id === cid || ra.customer_id === cid;
          }).map((t) => {
            const sa = demoDb.accounts.find((a) => a.account_id === t.sender_account_id);
            return { ...t, direction: sa.customer_id === cid ? 'OUTBOUND' : 'INBOUND' };
          });
          return { ok: true, customer, accounts, transfers };
        }
        const customers = demoDb.customers.map((c) => {
          const accs = demoDb.accounts.filter((a) => a.customer_id === c.customer_id);
          const kyc = demoLatestKyc(c.customer_id);
          return {
            ...c,
            wallet_summary: accs.map((a) => `${a.currency_code}:${a.balance}`).join('|'),
            verification_status: kyc?.verification_status || 'PENDING',
            document_type: kyc?.document_type || 'PASSPORT',
            transfer_count: demoEnrichedTransfers().filter((t) => {
              const sa = demoDb.accounts.find((a) => a.account_id === t.sender_account_id);
              const ra = demoDb.accounts.find((a) => a.account_id === t.recipient_account_id);
              return sa.customer_id === c.customer_id || ra.customer_id === c.customer_id;
            }).length,
          };
        });
        return { ok: true, customers };
      }
      if (method === 'POST') {
        if (demoDb.customers.some((c) => c.email.toLowerCase() === String(body.email).toLowerCase())) {
          throw new Error('A customer with this email address already exists.');
        }
        const id = Math.max(0, ...demoDb.customers.map((c) => c.customer_id)) + 1;
        demoDb.customers.push({ customer_id: id, full_name: body.full_name, email: body.email, country: body.country, created_at: nowSql() });
        const vid = Math.max(0, ...demoDb.verifications.map((v) => v.verification_id)) + 1;
        demoDb.verifications.push({ verification_id: vid, customer_id: id, verification_status: body.verification_status || 'PENDING', document_type: body.document_type || 'PASSPORT', verified_at: body.verification_status === 'VERIFIED' ? nowSql() : null });
        return { ok: true, customer_id: id, message: 'Customer profile and compliance record created.' };
      }
      if (method === 'PATCH') {
        const kyc = demoLatestKyc(body.customer_id);
        if (kyc) {
          kyc.verification_status = body.verification_status;
          kyc.document_type = body.document_type;
          kyc.verified_at = body.verification_status === 'VERIFIED' ? nowSql() : null;
        }
        return { ok: true, message: `Compliance status updated to ${body.verification_status}.` };
      }
    }

    if (route === 'rates.php') {
      if (method === 'GET') {
        return { ok: true, latest: demoLatestRates(), rates: [...demoDb.rates].reverse() };
      }
      if (method === 'POST') {
        if (body.from_currency === body.to_currency) throw new Error('Source and destination currencies must be different.');
        if (!(Number(body.rate_value) > 0)) throw new Error('Exchange rate must be greater than zero.');
        const id = Math.max(0, ...demoDb.rates.map((r) => r.rate_id)) + 1;
        demoDb.rates.push({ rate_id: id, from_currency: body.from_currency, to_currency: body.to_currency, rate_value: Number(body.rate_value), rate_timestamp: nowSql() });
        return { ok: true, rate_id: id, message: `Published rate ${body.from_currency} → ${body.to_currency}` };
      }
    }

    if (route === 'transfers.php') {
      if (method === 'GET') {
        if (params.get('id')) {
          const tid = Number(params.get('id'));
          const transfer = demoEnrichedTransfers().find((t) => t.transfer_id === tid);
          const history = demoDb.records.filter((r) => r.transfer_id === tid);
          return { ok: true, transfer, history };
        }
        return { ok: true, transfers: demoEnrichedTransfers() };
      }
      if (method === 'POST') {
        const existing = demoDb.transfers.find((t) => t.idempotency_key === body.idempotency_key);
        if (existing) {
          return { ok: true, idempotent_replay: true, transfer: existing, message: `Idempotency key '${body.idempotency_key}' already processed — returning transfer #${existing.transfer_id} without duplicate debit.` };
        }
        if (body.sender_account_id === body.recipient_account_id) throw new Error('Sender and recipient accounts must be different.');
        const sender = demoDb.accounts.find((a) => a.account_id === body.sender_account_id);
        const recipient = demoDb.accounts.find((a) => a.account_id === body.recipient_account_id);
        if (!sender || !recipient) throw new Error('Account not found.');
        if (sender.account_status !== 'ACTIVE' || recipient.account_status !== 'ACTIVE') throw new Error('Both accounts must be ACTIVE.');
        const sc = demoDb.customers.find((c) => c.customer_id === sender.customer_id);
        const kyc = demoLatestKyc(sc.customer_id)?.verification_status || 'PENDING';
        if (kyc !== 'VERIFIED') throw new Error(`Compliance hold: ${sc.full_name} has KYC status '${kyc}'. Verify customer compliance before transferring.`);
        const rate = demoLatestRates().find((r) => r.from_currency === sender.currency_code && r.to_currency === recipient.currency_code);
        if (!rate) throw new Error(`No exchange rate configured for ${sender.currency_code} → ${recipient.currency_code}.`);
        const amt = Number(body.source_amount);
        const fee = feeFor(amt, sender.currency_code);
        const dest = Math.round(amt * rate.rate_value * 100) / 100;
        const debit = Math.round((amt + fee) * 100) / 100;
        if (sender.balance < debit) throw new Error(`Insufficient balance: need ${sender.currency_code} ${debit.toFixed(2)}, available ${sender.balance.toFixed(2)}. Transaction rolled back.`);
        const instant = body.execution_mode !== 'staged';
        if (instant) {
          sender.balance = Math.round((sender.balance - debit) * 100) / 100;
          recipient.balance = Math.round((recipient.balance + dest) * 100) / 100;
        }
        const tid = Math.max(0, ...demoDb.transfers.map((t) => t.transfer_id)) + 1;
        const now = nowSql();
        demoDb.transfers.push({ transfer_id: tid, sender_account_id: sender.account_id, recipient_account_id: recipient.account_id, rate_id: rate.rate_id, source_currency: sender.currency_code, destination_currency: recipient.currency_code, source_amount: amt, applied_rate: rate.rate_value, destination_amount: dest, fee_amount: fee, status: instant ? 'COMPLETED' : 'PENDING', idempotency_key: body.idempotency_key, created_at: now });
        let rid = Math.max(0, ...demoDb.records.map((r) => r.record_id)) + 1;
        if (instant) {
          demoDb.records.push({ record_id: rid++, transfer_id: tid, event_status: 'PENDING', event_note: 'Request created & idempotency key locked', created_at: now });
          demoDb.records.push({ record_id: rid++, transfer_id: tid, event_status: 'PROCESSING', event_note: 'KYC & account balances verified', created_at: now });
          demoDb.records.push({ record_id: rid++, transfer_id: tid, event_status: 'COMPLETED', event_note: 'Atomic debit & credit settled', created_at: now });
        } else {
          demoDb.records.push({ record_id: rid++, transfer_id: tid, event_status: 'PENDING', event_note: 'Transfer staged and awaiting processing', created_at: now });
        }
        return { ok: true, idempotent_replay: false, transfer_id: tid, status: instant ? 'COMPLETED' : 'PENDING', message: instant ? `Transfer #${tid} settled atomically.` : `Transfer #${tid} staged as PENDING.` };
      }
      if (method === 'PATCH') {
        const t = demoDb.transfers.find((x) => x.transfer_id === body.transfer_id);
        if (!t) throw new Error('Transfer not found.');
        if (body.next_status === 'COMPLETED') {
          const sender = demoDb.accounts.find((a) => a.account_id === t.sender_account_id);
          const recipient = demoDb.accounts.find((a) => a.account_id === t.recipient_account_id);
          const sc = demoDb.customers.find((c) => c.customer_id === sender.customer_id);
          const kyc = demoLatestKyc(sc.customer_id)?.verification_status || 'PENDING';
          if (kyc !== 'VERIFIED') throw new Error(`Compliance hold: ${sc.full_name} has KYC status '${kyc}'. Verify customer compliance before settling.`);
          const debit = Math.round((t.source_amount + t.fee_amount) * 100) / 100;
          if (sender.balance < debit) throw new Error('Insufficient sender balance.');
          sender.balance = Math.round((sender.balance - debit) * 100) / 100;
          recipient.balance = Math.round((recipient.balance + t.destination_amount) * 100) / 100;
        }
        t.status = body.next_status;
        const rid = Math.max(0, ...demoDb.records.map((r) => r.record_id)) + 1;
        demoDb.records.push({ record_id: rid, transfer_id: t.transfer_id, event_status: body.next_status, event_note: `Transfer marked ${body.next_status}`, created_at: nowSql() });
        return { ok: true, message: `Transfer #${t.transfer_id} transitioned to ${body.next_status}.` };
      }
    }

    if (route === 'reports.php') {
      const byStatus = {};
      const corridors = {};
      demoDb.transfers.forEach((t) => {
        if (!byStatus[t.status]) byStatus[t.status] = { status: t.status, transfer_count: 0, total_source_amount: 0, total_fees: 0 };
        byStatus[t.status].transfer_count += 1;
        byStatus[t.status].total_source_amount += t.source_amount;
        byStatus[t.status].total_fees += t.fee_amount;

        const key = `${t.source_currency}->${t.destination_currency}`;
        if (!corridors[key]) corridors[key] = { source_currency: t.source_currency, destination_currency: t.destination_currency, total_count: 0, completed_count: 0, completed_source_volume: 0, completed_dest_volume: 0, completed_fees: 0 };
        corridors[key].total_count += 1;
        if (t.status === 'COMPLETED') {
          corridors[key].completed_count += 1;
          corridors[key].completed_source_volume += t.source_amount;
          corridors[key].completed_dest_volume += t.destination_amount;
          corridors[key].completed_fees += t.fee_amount;
        }
      });
      const enriched = demoEnrichedTransfers();
      const failed = enriched.filter((t) => t.status === 'FAILED' || t.status === 'CANCELLED').map((t) => {
        const rec = demoDb.records.filter((r) => r.transfer_id === t.transfer_id && (r.event_status === 'FAILED' || r.event_status === 'CANCELLED')).pop();
        return { ...t, failure_note: rec?.event_note || '—' };
      });
      const customerActivity = demoDb.customers.map((c) => {
        const accIds = demoDb.accounts.filter((a) => a.customer_id === c.customer_id).map((a) => a.account_id);
        const sent = demoDb.transfers.filter((t) => accIds.includes(t.sender_account_id));
        const recv = demoDb.transfers.filter((t) => accIds.includes(t.recipient_account_id));
        const allDates = [...sent, ...recv].map((t) => t.created_at).sort();
        return {
          customer_id: c.customer_id,
          full_name: c.full_name,
          country: c.country,
          kyc_status: demoLatestKyc(c.customer_id)?.verification_status || 'PENDING',
          wallet_count: accIds.length,
          sent_count: sent.length,
          received_count: recv.length,
          last_activity: allDates[allDates.length - 1] || null,
        };
      });
      return { ok: true, volume_by_status: Object.values(byStatus), corridors: Object.values(corridors), failed_transactions: failed, customer_activity: customerActivity };
    }

    throw new Error('Unknown route');
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function money(amount, currency = '') {
    const formatted = Number(amount || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return currency ? `${esc(currency)} ${formatted}` : formatted;
  }

  function rateText(value) {
    return Number(value || 0).toFixed(6).replace(/0+$/, '').replace(/\.$/, '.0');
  }

  function feeFor(amount, currency) {
    const mins = { PKR: 100, USD: 1, GBP: 1, EUR: 1 };
    const min = mins[currency] ?? 1;
    return Math.round(Math.max(min, amount * 0.015) * 100) / 100;
  }

  function tag(status, customLabel = null) {
    const s = String(status || 'UNKNOWN').toUpperCase();
    let cls = 'tag-neutral';
    if (s === 'COMPLETED' || s === 'VERIFIED' || s === 'ACTIVE' || s === 'PASS') cls = 'tag-ok';
    else if (s === 'PENDING') cls = 'tag-warn';
    else if (s === 'PROCESSING') cls = 'tag-info';
    else if (s === 'FAILED' || s === 'REJECTED' || s === 'FROZEN' || s === 'CANCELLED' || s === 'BLOCK') cls = 'tag-danger';
    return `<span class="tag ${cls}">${esc(customLabel || s)}</span>`;
  }

  function newIdemKey() {
    return `wise-tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function getLatestRate(from, to) {
    return state.latestRates.find((r) => r.from_currency === from && r.to_currency === to) || null;
  }

  async function api(path, options = {}) {
    if (state.staticMode) {
      return demoApi(path, options);
    }
    try {
      const res = await fetch(`api/${path}`, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
      });
      const text = await res.text();
      const data = JSON.parse(text);
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    } catch (err) {
      if (err instanceof SyntaxError || err.name === 'TypeError') {
        state.staticMode = true;
        const note = document.getElementById('backendStatusNote');
        if (note) note.innerHTML = '<span class="dot"></span><span>Static Demo (GitHub Pages)</span>';
        return demoApi(path, options);
      }
      throw err;
    }
  }

  function toast(message, type = 'ok') {
    const stack = document.getElementById('toastRegion');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${esc(message)}</span><button type="button" class="link-btn" aria-label="Dismiss">✕</button>`;
    el.querySelector('button').addEventListener('click', () => el.remove());
    stack.appendChild(el);
    setTimeout(() => el.isConnected && el.remove(), 5000);
  }

  function switchView(name) {
    const view = Object.hasOwn(VIEWS, name) ? name : 'overview';
    window.scrollTo(0, 0);
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    document.querySelectorAll('.nav-link').forEach((b) => b.classList.toggle('active', b.dataset.view === view));

    document.getElementById('pageTitle').textContent = VIEWS[view].title;
    document.getElementById('pageSubtitle').textContent = VIEWS[view].subtitle;

    closeSidebar();
    if (window.location.hash !== `#${view}`) {
      history.replaceState(null, '', `#${view}`);
    }
  }

  function openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarBackdrop').classList.add('open');
  }

  function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
  }

  function openDrawer(title, subtitle, html) {
    document.getElementById('drawerTitle').textContent = title;
    document.getElementById('drawerSubtitle').textContent = subtitle || '';
    document.getElementById('drawerBody').innerHTML = html;
    document.getElementById('detailDrawer').classList.add('open');
    document.getElementById('drawerBackdrop').classList.add('open');
    document.getElementById('detailDrawer').setAttribute('aria-hidden', 'false');
  }

  function closeDrawer() {
    document.getElementById('detailDrawer').classList.remove('open');
    document.getElementById('drawerBackdrop').classList.remove('open');
    document.getElementById('detailDrawer').setAttribute('aria-hidden', 'true');
  }

  function openModal(title, html) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = html;
    document.getElementById('appModal').classList.add('open');
    document.getElementById('modalBackdrop').classList.add('open');
    document.getElementById('appModal').setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    document.getElementById('appModal').classList.remove('open');
    document.getElementById('modalBackdrop').classList.remove('open');
    document.getElementById('appModal').setAttribute('aria-hidden', 'true');
  }

  async function loadAll() {
    try {
      const [dash, acc, cust, rates, txs, reports] = await Promise.all([
        api('dashboard.php'),
        api('accounts.php'),
        api('customers.php'),
        api('rates.php'),
        api('transfers.php'),
        api('reports.php'),
      ]);
      state.dashboard = dash;
      state.accounts = acc.accounts || [];
      state.customers = cust.customers || [];
      state.rates = rates.rates || [];
      state.latestRates = rates.latest || [];
      state.transfers = txs.transfers || [];
      state.reports = reports;

      renderOverview();
      fillTransferSelectors();
      updateSendSummary();
      renderWallets();
      renderTransfers();
      renderCustomers();
      renderRates();
      renderReports();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderOverview() {
    const d = state.dashboard;
    if (!d) return;
    const { customers, accounts, transfers } = d.summary;

    document.getElementById('overviewKpis').innerHTML = `
      <div class="kpi">
        <div class="kpi-top"><span>Active Wallets</span>${tag('ACTIVE')}</div>
        <div class="kpi-val">${esc(accounts.active_accounts)}</div>
        <div class="kpi-sub">${esc(accounts.total_accounts)} total (${esc(accounts.frozen_accounts)} frozen)</div>
      </div>
      <div class="kpi">
        <div class="kpi-top"><span>Completed Transfers</span>${tag('COMPLETED')}</div>
        <div class="kpi-val">${esc(transfers.completed_transfers)}</div>
        <div class="kpi-sub">${esc(transfers.total_transfers)} total transfers</div>
      </div>
      <div class="kpi">
        <div class="kpi-top"><span>In-Flight / Alerts</span>${tag('PENDING')}</div>
        <div class="kpi-val">${esc(transfers.in_flight_transfers)}</div>
        <div class="kpi-sub">${esc(transfers.failed_transfers)} failed or cancelled</div>
      </div>
      <div class="kpi">
        <div class="kpi-top"><span>Verified Customers</span>${tag('VERIFIED')}</div>
        <div class="kpi-val">${esc(customers.verified_customers)} / ${esc(customers.total_customers)}</div>
        <div class="kpi-sub">${esc(customers.pending_kyc)} pending · ${esc(customers.rejected_kyc)} rejected</div>
      </div>
    `;

    document.getElementById('currencyLiquidityStrip').innerHTML = d.balances_by_currency
      .map(
        (c) => `
        <div class="liq-card">
          <span class="liq-code">${esc(c.currency_code)}</span>
          <div>
            <div class="liq-bal">${money(c.total_balance)}</div>
            <small class="liq-sub">${esc(c.wallet_count)} active wallet${Number(c.wallet_count) === 1 ? '' : 's'}</small>
          </div>
        </div>
      `
      )
      .join('');

    const tbody = document.getElementById('overviewRecentTransfers');
    if (!d.recent_transfers.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty">No transfers yet.</td></tr>';
      return;
    }

    tbody.innerHTML = d.recent_transfers
      .map(
        (t) => `
        <tr class="clickable" data-track-id="${esc(t.transfer_id)}">
          <td class="mono">#${esc(t.transfer_id)}</td>
          <td>${esc(t.sender_name)}</td>
          <td>${esc(t.recipient_name)}</td>
          <td class="mono">${esc(t.source_currency)} → ${esc(t.destination_currency)}</td>
          <td class="num mono">${money(t.source_amount, t.source_currency)}</td>
          <td class="num mono">${money(t.destination_amount, t.destination_currency)}</td>
          <td>${tag(t.status)}</td>
          <td class="mono">${esc(t.created_at)}</td>
        </tr>
      `
      )
      .join('');
  }

  function fillTransferSelectors() {
    const senderSel = document.getElementById('txSender');
    const recipientSel = document.getElementById('txRecipient');
    const prevS = senderSel.value;
    const prevR = recipientSel.value;
    const isFirst = !senderSel.options.length;

    const opts = state.accounts
      .map((a) => `<option value="${esc(a.account_id)}">#${esc(a.account_id)} · ${esc(a.full_name)} (${esc(a.currency_code)})</option>`)
      .join('');

    senderSel.innerHTML = opts;
    recipientSel.innerHTML = opts;

    if (prevS && state.accounts.some((a) => String(a.account_id) === String(prevS))) senderSel.value = prevS;
    if (prevR && state.accounts.some((a) => String(a.account_id) === String(prevR))) recipientSel.value = prevR;

    if (isFirst && state.accounts.length >= 2) {
      const s = state.accounts.find((a) => a.kyc_status === 'VERIFIED' && a.account_status === 'ACTIVE') || state.accounts[0];
      const r = state.accounts.find((a) => a.account_id !== s.account_id && getLatestRate(s.currency_code, a.currency_code)) || state.accounts[1];
      senderSel.value = s.account_id;
      recipientSel.value = r.account_id;
    }

    const keyInput = document.getElementById('txIdempotencyKey');
    if (!keyInput.value.trim()) keyInput.value = newIdemKey();
  }

  function updateSendSummary() {
    const sId = Number(document.getElementById('txSender').value);
    const rId = Number(document.getElementById('txRecipient').value);
    const amt = Number(document.getElementById('txAmount').value || 0);

    const sender = state.accounts.find((a) => Number(a.account_id) === sId);
    const recipient = state.accounts.find((a) => Number(a.account_id) === rId);

    document.getElementById('txSenderBalance').value = sender
      ? money(sender.balance, sender.currency_code)
      : '—';
    document.getElementById('txSenderMeta').textContent = sender
      ? `${sender.account_status} · KYC: ${sender.kyc_status}`
      : '';
    document.getElementById('txRecipientMeta').textContent = recipient
      ? `${recipient.account_status} · ${recipient.country}`
      : '';

    const rate = sender && recipient ? getLatestRate(sender.currency_code, recipient.currency_code) : null;
    const fee = sender && amt > 0 ? feeFor(amt, sender.currency_code) : 0;
    const debit = amt + fee;
    const dest = rate && amt > 0 ? amt * Number(rate.rate_value) : 0;

    document.getElementById('qbSend').textContent = sender && amt > 0 ? money(amt, sender.currency_code) : '—';
    document.getElementById('qbFee').textContent = sender && amt > 0 ? money(fee, sender.currency_code) : '—';
    document.getElementById('qbTotalDebit').textContent = sender && amt > 0 ? money(debit, sender.currency_code) : '—';
    document.getElementById('qbRate').textContent = rate ? `1 ${sender.currency_code} = ${rateText(rate.rate_value)} ${recipient.currency_code}` : 'Unavailable';
    document.getElementById('qbReceive').textContent = rate && amt > 0 ? money(dest, recipient.currency_code) : '—';
    document.getElementById('qbRateTime').textContent = rate ? `Rate #${rate.rate_id} captured ${rate.rate_timestamp}` : 'No FX rate published for this pair';
    document.getElementById('txCorridorBadge').textContent = sender && recipient ? `${sender.currency_code} → ${recipient.currency_code}` : '—';

    const checks = [
      ['Distinct sender & recipient wallets', Boolean(sender && recipient && sender.account_id !== recipient.account_id)],
      ['Sender KYC verified', Boolean(sender && sender.kyc_status === 'VERIFIED')],
      ['Both wallets ACTIVE', Boolean(sender && recipient && sender.account_status === 'ACTIVE' && recipient.account_status === 'ACTIVE')],
      ['FX rate available', Boolean(rate)],
      ['Sufficient balance', Boolean(sender && amt > 0 && Number(sender.balance) >= debit)],
    ];

    document.getElementById('txPreflightList').innerHTML = checks
      .map(([label, ok]) => `<div class="check-row"><span>${esc(label)}</span>${tag(ok ? 'PASS' : 'BLOCK')}</div>`)
      .join('');
  }

  function renderWallets() {
    const currencies = [...new Set(state.accounts.map((a) => a.currency_code))].sort();
    const curSel = document.getElementById('accCurrencyFilter');
    const prev = curSel.value;
    curSel.innerHTML = '<option value="">All Currencies</option>' + currencies.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (currencies.includes(prev)) curSel.value = prev;

    const q = document.getElementById('accSearch').value.trim().toLowerCase();
    const cur = curSel.value;
    const st = document.getElementById('accStatusFilter').value;

    const list = state.accounts.filter((a) => {
      if (cur && a.currency_code !== cur) return false;
      if (st && a.account_status !== st) return false;
      if (q && !`${a.full_name} ${a.email} ${a.currency_code} ${a.country}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const grid = document.getElementById('walletGrid');
    if (!list.length) {
      grid.innerHTML = '<div class="card empty">No wallets match the filter.</div>';
      return;
    }

    grid.innerHTML = list
      .map((a) => {
        const nextStatus = a.account_status === 'ACTIVE' ? 'FROZEN' : 'ACTIVE';
        const toggleText = a.account_status === 'ACTIVE' ? 'Freeze' : 'Activate';
        return `
          <article class="wallet-card">
            <div class="wallet-head">
              <div>
                <strong>${esc(a.full_name)}</strong>
                <small>Wallet #${esc(a.account_id)} · ${esc(a.country)}</small>
              </div>
              <span class="liq-code">${esc(a.currency_code)}</span>
            </div>
            <div class="wallet-bal">${money(a.balance, a.currency_code)}</div>
            <div class="wallet-meta">
              <span>Status: ${tag(a.account_status)}</span>
              <span>KYC: ${tag(a.kyc_status)}</span>
            </div>
            <div class="wallet-actions">
              <button type="button" class="btn btn-primary btn-xs" data-deposit-id="${esc(a.account_id)}" ${a.account_status !== 'ACTIVE' ? 'disabled' : ''}>Deposit</button>
              <button type="button" class="btn btn-light btn-xs" data-toggle-acc="${esc(a.account_id)}" data-next-status="${nextStatus}">${toggleText}</button>
              ${a.account_status !== 'CLOSED' ? `<button type="button" class="btn btn-danger btn-xs" data-toggle-acc="${esc(a.account_id)}" data-next-status="CLOSED">Close</button>` : ''}
            </div>
          </article>
        `;
      })
      .join('');
  }

  function showNewWalletModal() {
    const custOpts = state.customers.map((c) => `<option value="${esc(c.customer_id)}">${esc(c.full_name)} (${esc(c.country)})</option>`).join('');
    openModal(
      'Open Multi-Currency Wallet',
      `
        <form id="newWalletForm" class="form">
          <label class="field"><span>Customer</span><select name="customer_id" required>${custOpts}</select></label>
          <div class="form-row-2">
            <label class="field"><span>Currency (ISO)</span><input type="text" name="currency_code" maxlength="3" placeholder="AED" required /></label>
            <label class="field"><span>Opening Balance</span><input type="number" name="balance" min="0" step="0.01" value="500.00" required /></label>
          </div>
          <div class="form-foot-end">
            <button type="button" class="btn btn-light" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary">Create Wallet</button>
          </div>
        </form>
      `
    );

    document.getElementById('newWalletForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('accounts.php', {
          method: 'POST',
          body: JSON.stringify({
            customer_id: Number(fd.get('customer_id')),
            currency_code: String(fd.get('currency_code')).toUpperCase().trim(),
            balance: Number(fd.get('balance')),
          }),
        });
        toast(res.message);
        closeModal();
        await loadAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  function showDepositModal(accountId) {
    const acc = state.accounts.find((a) => Number(a.account_id) === Number(accountId));
    if (!acc) return;
    openModal(
      `Deposit to ${acc.currency_code} Wallet #${acc.account_id}`,
      `
        <form id="depositForm" class="form">
          <div class="summary-box">
            <div class="kv"><span>Holder</span><strong>${esc(acc.full_name)}</strong></div>
            <div class="kv"><span>Current Balance</span><strong class="mono">${money(acc.balance, acc.currency_code)}</strong></div>
          </div>
          <label class="field"><span>Deposit Amount (${esc(acc.currency_code)})</span><input type="number" name="amount" min="0.01" step="0.01" value="250.00" required /></label>
          <div class="form-foot-end">
            <button type="button" class="btn btn-light" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary">Add Funds</button>
          </div>
        </form>
      `
    );

    document.getElementById('depositForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const amount = Number(new FormData(e.target).get('amount'));
      try {
        const res = await api('accounts.php', {
          method: 'PATCH',
          body: JSON.stringify({ account_id: acc.account_id, action: 'deposit', amount }),
        });
        toast(res.message);
        closeModal();
        await loadAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  function renderTransfers() {
    const q = document.getElementById('txSearch').value.trim().toLowerCase();
    const list = state.transfers.filter((t) => {
      if (state.txFilter !== 'ALL' && t.status !== state.txFilter) return false;
      if (q && !`${t.sender_name} ${t.recipient_name} ${t.source_currency} ${t.destination_currency} ${t.idempotency_key} ${t.transfer_id}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const tbody = document.getElementById('transfersTableBody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty">No transfers match the filter.</td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map(
        (t) => `
        <tr>
          <td class="mono">#${esc(t.transfer_id)}</td>
          <td><div class="cell-stack"><strong>${esc(t.sender_name)} → ${esc(t.recipient_name)}</strong><small class="mono">${esc(t.created_at)}</small></div></td>
          <td class="mono">${esc(t.source_currency)} → ${esc(t.destination_currency)}</td>
          <td class="num mono">${money(t.source_amount, t.source_currency)}</td>
          <td class="num mono">${money(t.fee_amount, t.source_currency)}</td>
          <td class="num mono">${rateText(t.applied_rate)}</td>
          <td class="num mono">${money(t.destination_amount, t.destination_currency)}</td>
          <td>${tag(t.status)}</td>
          <td class="mono"><small>${esc(t.idempotency_key)}</small></td>
          <td><button type="button" class="btn btn-light btn-xs" data-track-id="${esc(t.transfer_id)}">Track (${esc(t.event_count)})</button></td>
        </tr>
      `
      )
      .join('');
  }

  async function openTransferTracker(transferId) {
    try {
      const data = await api(`transfers.php?id=${encodeURIComponent(transferId)}`);
      const t = data.transfer;
      const inFlight = t.status === 'PENDING' || t.status === 'PROCESSING';

      const controls = inFlight
        ? `
          <div class="summary-box">
            <small class="hint">Lifecycle Actions</small>
            <div class="actions-row">
              ${t.status === 'PENDING' ? `<button type="button" class="btn btn-light btn-xs" data-advance-tx="${t.transfer_id}" data-next="PROCESSING">Processing</button>` : ''}
              <button type="button" class="btn btn-primary btn-xs" data-advance-tx="${t.transfer_id}" data-next="COMPLETED">Settle &amp; Complete</button>
              <button type="button" class="btn btn-danger btn-xs" data-advance-tx="${t.transfer_id}" data-next="FAILED">Mark Failed</button>
              <button type="button" class="btn btn-light btn-xs" data-advance-tx="${t.transfer_id}" data-next="CANCELLED">Cancel</button>
            </div>
          </div>
        `
        : '';

      const events = data.history.length
        ? data.history
            .map(
              (ev) => `
              <div class="tl-item">
                <div class="tl-top">${tag(ev.event_status)}<small class="mono hint">${esc(ev.created_at)}</small></div>
                <div>${esc(ev.event_note || 'Status recorded')}</div>
              </div>
            `
            )
            .join('')
        : '<div class="empty">No events recorded.</div>';

      openDrawer(
        `Transfer #${t.transfer_id}`,
        `${t.source_currency} → ${t.destination_currency} · ${t.idempotency_key}`,
        `
          <div class="summary-box">
            <div class="kv"><span>Status</span>${tag(t.status)}</div>
            <div class="kv"><span>Sender</span><strong>${esc(t.sender_name)} (${esc(t.sender_country)})</strong></div>
            <div class="kv"><span>Recipient</span><strong>${esc(t.recipient_name)} (${esc(t.recipient_country)})</strong></div>
            <div class="kv"><span>Sent + Fee</span><strong class="mono">${money(t.source_amount, t.source_currency)} + ${money(t.fee_amount)}</strong></div>
            <div class="kv"><span>Applied Rate</span><strong class="mono">${rateText(t.applied_rate)}</strong></div>
            <div class="kv highlight"><span>Delivered</span><strong class="mono">${money(t.destination_amount, t.destination_currency)}</strong></div>
          </div>
          ${controls}
          <div>
            <strong style="display:block; margin-bottom:8px;">Event History (${data.history.length})</strong>
            <div class="timeline">${events}</div>
          </div>
        `
      );
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderCustomers() {
    const q = document.getElementById('custSearch').value.trim().toLowerCase();
    const list = state.customers.filter((c) => !q || `${c.full_name} ${c.email} ${c.country}`.toLowerCase().includes(q));
    const tbody = document.getElementById('customersTableBody');

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty">No customers found.</td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map((c) => {
        const wallets = c.wallet_summary
          ? c.wallet_summary.split('|').map((w) => {
              const [cur, bal] = w.split(':');
              return `<span class="wallet-tag">${esc(cur)} ${money(bal)}</span>`;
            }).join('')
          : '<small class="hint">None</small>';

        return `
          <tr>
            <td class="mono">#${esc(c.customer_id)}</td>
            <td><div class="cell-stack"><strong>${esc(c.full_name)}</strong><small>${esc(c.email)}</small></div></td>
            <td>${esc(c.country)}</td>
            <td><div class="wallet-tags">${wallets}</div></td>
            <td>${tag(c.verification_status || 'PENDING')}</td>
            <td class="mono"><small>${esc(c.document_type || '—')}</small></td>
            <td class="num mono">${esc(c.transfer_count)}</td>
            <td>
              <div class="actions-row">
                <button type="button" class="btn btn-light btn-xs" data-cust-activity="${esc(c.customer_id)}">Activity</button>
                <button type="button" class="btn btn-primary btn-xs" data-cust-kyc="${esc(c.customer_id)}">KYC</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function showNewCustomerModal() {
    openModal(
      'Register Customer',
      `
        <form id="newCustomerForm" class="form">
          <label class="field"><span>Full Name</span><input type="text" name="full_name" placeholder="Zainab Tariq" required /></label>
          <label class="field"><span>Email</span><input type="email" name="email" placeholder="zainab@example.test" required /></label>
          <div class="form-row-2">
            <label class="field"><span>Country</span><input type="text" name="country" placeholder="Pakistan" required /></label>
            <label class="field"><span>Document</span>
              <select name="document_type"><option value="PASSPORT">PASSPORT</option><option value="NATIONAL_ID">NATIONAL_ID</option><option value="DRIVING_LICENSE">DRIVING_LICENSE</option></select>
            </label>
          </div>
          <label class="field"><span>Initial KYC Status</span>
            <select name="verification_status"><option value="VERIFIED">VERIFIED</option><option value="PENDING">PENDING</option><option value="REJECTED">REJECTED</option></select>
          </label>
          <div class="form-foot-end">
            <button type="button" class="btn btn-light" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary">Register</button>
          </div>
        </form>
      `
    );

    document.getElementById('newCustomerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await api('customers.php', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())),
        });
        toast(res.message);
        closeModal();
        await loadAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  function showKycModal(customerId) {
    const cust = state.customers.find((c) => Number(c.customer_id) === Number(customerId));
    if (!cust) return;
    openModal(
      `KYC Verification — ${cust.full_name}`,
      `
        <form id="kycForm" class="form">
          <div class="summary-box">
            <div class="kv"><span>Customer</span><strong>${esc(cust.full_name)}</strong></div>
            <div class="kv"><span>Current Status</span>${tag(cust.verification_status || 'PENDING')}</div>
          </div>
          <div class="form-row-2">
            <label class="field"><span>Decision</span>
              <select name="verification_status">
                <option value="VERIFIED" ${cust.verification_status === 'VERIFIED' ? 'selected' : ''}>VERIFIED</option>
                <option value="PENDING" ${cust.verification_status === 'PENDING' ? 'selected' : ''}>PENDING</option>
                <option value="REJECTED" ${cust.verification_status === 'REJECTED' ? 'selected' : ''}>REJECTED</option>
              </select>
            </label>
            <label class="field"><span>Document</span>
              <select name="document_type">
                <option value="PASSPORT" ${cust.document_type === 'PASSPORT' ? 'selected' : ''}>PASSPORT</option>
                <option value="NATIONAL_ID" ${cust.document_type === 'NATIONAL_ID' ? 'selected' : ''}>NATIONAL_ID</option>
                <option value="DRIVING_LICENSE" ${cust.document_type === 'DRIVING_LICENSE' ? 'selected' : ''}>DRIVING_LICENSE</option>
              </select>
            </label>
          </div>
          <div class="form-foot-end">
            <button type="button" class="btn btn-light" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `
    );

    document.getElementById('kycForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('customers.php', {
          method: 'PATCH',
          body: JSON.stringify({
            customer_id: cust.customer_id,
            verification_status: fd.get('verification_status'),
            document_type: fd.get('document_type'),
          }),
        });
        toast(res.message);
        closeModal();
        await loadAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  async function openCustomerActivity(customerId) {
    try {
      const data = await api(`customers.php?id=${encodeURIComponent(customerId)}`);
      const c = data.customer;

      const wallets = data.accounts.length
        ? data.accounts.map((a) => `<div class="kv"><span>#${esc(a.account_id)} ${esc(a.currency_code)} · ${tag(a.account_status)}</span><strong class="mono">${money(a.balance, a.currency_code)}</strong></div>`).join('')
        : '<div class="empty">No wallets.</div>';

      const txs = data.transfers.length
        ? data.transfers
            .map(
              (t) => `
              <div class="tl-item">
                <div class="tl-top"><strong>${esc(t.direction)} #${esc(t.transfer_id)}</strong>${tag(t.status)}</div>
                <div>${esc(t.sender_name)} → ${esc(t.recipient_name)} (<span class="mono">${money(t.source_amount, t.source_currency)} → ${money(t.destination_amount, t.destination_currency)}</span>)</div>
                <small class="mono hint">${esc(t.created_at)}</small>
              </div>
            `
            )
            .join('')
        : '<div class="empty">No transfer activity.</div>';

      openDrawer(
        c.full_name,
        `${c.email} · ${c.country}`,
        `
          <div class="summary-box"><strong style="font-size:12.5px;">Wallets (${data.accounts.length})</strong>${wallets}</div>
          <div><strong style="display:block; margin-bottom:8px;">Transfer Activity (${data.transfers.length})</strong><div class="timeline">${txs}</div></div>
        `
      );
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderRates() {
    const froms = [...new Set(state.latestRates.map((r) => r.from_currency))].sort();
    const tos = [...new Set(state.latestRates.map((r) => r.to_currency))].sort();

    const fSel = document.getElementById('fxCalcFrom');
    const tSel = document.getElementById('fxCalcTo');
    const pf = fSel.value || 'USD';
    const pt = tSel.value || 'GBP';

    fSel.innerHTML = froms.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    tSel.innerHTML = tos.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (froms.includes(pf)) fSel.value = pf;
    if (tos.includes(pt)) tSel.value = pt;

    updateFxCalc();

    document.getElementById('ratesTableBody').innerHTML = state.rates.length
      ? state.rates
          .map(
            (r) => `
            <tr>
              <td class="mono">#${esc(r.rate_id)}</td>
              <td class="mono"><strong>${esc(r.from_currency)} → ${esc(r.to_currency)}</strong></td>
              <td class="num mono">${rateText(r.rate_value)}</td>
              <td class="mono">${esc(r.rate_timestamp)}</td>
            </tr>
          `
          )
          .join('')
      : '<tr><td colspan="4" class="empty">No rates recorded.</td></tr>';
  }

  function updateFxCalc() {
    const amt = Number(document.getElementById('fxCalcAmount').value || 0);
    const from = document.getElementById('fxCalcFrom').value;
    const to = document.getElementById('fxCalcTo').value;
    const out = document.getElementById('fxCalcOutput');
    const meta = document.getElementById('fxCalcMeta');

    const rate = getLatestRate(from, to);
    if (!rate || amt <= 0) {
      out.textContent = rate ? '—' : 'Unavailable';
      meta.textContent = rate ? 'Enter amount > 0' : `Publish ${from} → ${to} to enable conversion`;
      return;
    }
    out.textContent = money(amt * Number(rate.rate_value), to);
    meta.textContent = `1 ${from} = ${rateText(rate.rate_value)} ${to} · ${rate.rate_timestamp}`;
  }

  function renderReports() {
    const r = state.reports;
    if (!r) return;

    document.getElementById('reportStatusBody').innerHTML = r.volume_by_status
      .map((row) => `<tr><td>${tag(row.status)}</td><td class="num mono">${esc(row.transfer_count)}</td><td class="num mono">${money(row.total_source_amount)}</td><td class="num mono">${money(row.total_fees)}</td></tr>`)
      .join('');

    document.getElementById('reportCorridorsBody').innerHTML = r.corridors
      .map((c) => `<tr><td class="mono"><strong>${esc(c.source_currency)} → ${esc(c.destination_currency)}</strong></td><td class="num mono">${esc(c.completed_count)} / ${esc(c.total_count)}</td><td class="num mono">${money(c.completed_source_volume, c.source_currency)}</td><td class="num mono">${money(c.completed_dest_volume, c.destination_currency)}</td><td class="num mono">${money(c.completed_fees, c.source_currency)}</td></tr>`)
      .join('');

    document.getElementById('reportFailedBody').innerHTML = r.failed_transactions.length
      ? r.failed_transactions
          .map((f) => `<tr><td class="mono">#${esc(f.transfer_id)}</td><td>${esc(f.sender_name)} → ${esc(f.recipient_name)}</td><td class="mono">${esc(f.source_currency)} → ${esc(f.destination_currency)}</td><td class="num mono">${money(f.source_amount, f.source_currency)}</td><td>${tag(f.status)}</td><td>${esc(f.failure_note || '—')}</td><td class="mono">${esc(f.created_at)}</td></tr>`)
          .join('')
      : '<tr><td colspan="7" class="empty">No failed or cancelled transfers.</td></tr>';

    document.getElementById('reportCustomerActivityBody').innerHTML = r.customer_activity
      .map((ca) => `<tr><td><strong>${esc(ca.full_name)}</strong></td><td>${esc(ca.country)}</td><td>${tag(ca.kyc_status)}</td><td class="num mono">${esc(ca.wallet_count)}</td><td class="num mono">${esc(ca.sent_count)}</td><td class="num mono">${esc(ca.received_count)}</td><td class="mono">${esc(ca.last_activity || '—')}</td></tr>`)
      .join('');
  }

  function bindEvents() {
    document.querySelectorAll('.nav-link').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));
    document.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault();
      switchView(b.dataset.jump);
    }));

    document.getElementById('openSidebarBtn').addEventListener('click', openSidebar);
    document.getElementById('closeSidebarBtn').addEventListener('click', closeSidebar);
    document.getElementById('sidebarBackdrop').addEventListener('click', closeSidebar);
    document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);
    document.getElementById('drawerBackdrop').addEventListener('click', closeDrawer);
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', closeModal);

    document.getElementById('refreshBtn').addEventListener('click', () => loadAll().then(() => toast('Data refreshed.')));

    ['txSender', 'txRecipient', 'txAmount'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updateSendSummary);
      document.getElementById(id).addEventListener('change', updateSendSummary);
    });

    document.getElementById('genIdemBtn').addEventListener('click', () => {
      document.getElementById('txIdempotencyKey').value = newIdemKey();
    });

    document.getElementById('replayIdemBtn').addEventListener('click', () => {
      const key = state.lastIdempotencyKey || (state.transfers[0]?.idempotency_key ?? '');
      if (key) {
        document.getElementById('txIdempotencyKey').value = key;
        toast(`Loaded key '${key}' for duplicate-safe retry test.`, 'warn');
      }
    });

    document.getElementById('sendTransferForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        sender_account_id: Number(document.getElementById('txSender').value),
        recipient_account_id: Number(document.getElementById('txRecipient').value),
        source_amount: Number(document.getElementById('txAmount').value),
        execution_mode: document.getElementById('txMode').value,
        idempotency_key: document.getElementById('txIdempotencyKey').value.trim(),
      };
      try {
        const res = await api('transfers.php', { method: 'POST', body: JSON.stringify(payload) });
        state.lastIdempotencyKey = payload.idempotency_key;
        toast(res.message, res.idempotent_replay ? 'warn' : 'ok');
        document.getElementById('txIdempotencyKey').value = newIdemKey();
        await loadAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    ['accSearch', 'accCurrencyFilter', 'accStatusFilter'].forEach((id) => {
      document.getElementById(id).addEventListener('input', renderWallets);
      document.getElementById(id).addEventListener('change', renderWallets);
    });
    document.getElementById('openNewWalletModalBtn').addEventListener('click', showNewWalletModal);

    document.getElementById('txSearch').addEventListener('input', renderTransfers);
    document.querySelectorAll('#txStatusTabs .tab').forEach((t) => {
      t.addEventListener('click', () => {
        document.querySelectorAll('#txStatusTabs .tab').forEach((x) => x.classList.remove('active'));
        t.classList.add('active');
        state.txFilter = t.dataset.status;
        renderTransfers();
      });
    });

    document.getElementById('custSearch').addEventListener('input', renderCustomers);
    document.getElementById('openNewCustomerModalBtn').addEventListener('click', showNewCustomerModal);

    ['fxCalcAmount', 'fxCalcFrom', 'fxCalcTo'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updateFxCalc);
      document.getElementById(id).addEventListener('change', updateFxCalc);
    });

    document.getElementById('publishRateForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await api('rates.php', {
          method: 'POST',
          body: JSON.stringify({
            from_currency: document.getElementById('rateFrom').value.trim().toUpperCase(),
            to_currency: document.getElementById('rateTo').value.trim().toUpperCase(),
            rate_value: Number(document.getElementById('rateValue').value),
          }),
        });
        toast(res.message);
        document.getElementById('rateValue').value = '';
        await loadAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.addEventListener('click', async (e) => {
      if (e.target.closest('[data-close-modal]')) return closeModal();

      const track = e.target.closest('[data-track-id]');
      if (track) return openTransferTracker(track.dataset.trackId);

      const dep = e.target.closest('[data-deposit-id]');
      if (dep) return showDepositModal(dep.dataset.depositId);

      const tog = e.target.closest('[data-toggle-acc]');
      if (tog) {
        try {
          const res = await api('accounts.php', {
            method: 'PATCH',
            body: JSON.stringify({
              account_id: Number(tog.dataset.toggleAcc),
              action: 'status',
              account_status: tog.dataset.nextStatus,
            }),
          });
          toast(res.message);
          await loadAll();
        } catch (err) {
          toast(err.message, 'error');
        }
        return;
      }

      const adv = e.target.closest('[data-advance-tx]');
      if (adv) {
        try {
          const id = Number(adv.dataset.advanceTx);
          const res = await api('transfers.php', {
            method: 'PATCH',
            body: JSON.stringify({ transfer_id: id, next_status: adv.dataset.next }),
          });
          toast(res.message);
          await loadAll();
          openTransferTracker(id);
        } catch (err) {
          toast(err.message, 'error');
        }
        return;
      }

      const act = e.target.closest('[data-cust-activity]');
      if (act) return openCustomerActivity(act.dataset.custActivity);

      const kyc = e.target.closest('[data-cust-kyc]');
      if (kyc) return showKycModal(kyc.dataset.custKyc);
    });
  }

  function showPage() {
    const hash = window.location.hash.slice(1);
    const onCover = !Object.hasOwn(VIEWS, hash);
    document.getElementById('cover').hidden = !onCover;
    document.querySelector('.app').hidden = onCover;
    if (onCover) {
      closeSidebar();
      closeDrawer();
      closeModal();
      window.scrollTo(0, 0);
    } else {
      switchView(hash);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    window.addEventListener('hashchange', showPage);
    showPage();
    loadAll();
  });
})();
