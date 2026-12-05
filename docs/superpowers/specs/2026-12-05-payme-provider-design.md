# Design Doc: `@payuzs/payme` — Payme Business Merchant API

- **Status**: Approved for build (owner go-ahead 2026-12-05)
- **Author**: MausBot (payuzs maintainer)
- **Date**: 2026-12-05
- **Scope**: New package `@payuzs/payme` 0.1.0, plus checkout link and Subscribe API phases
- **Sources verified**: 2026-12-05 against <https://developer.help.paycom.uz/>

## 1. Intent & Context

Payme Business is the largest card-acceptance brand in Uzbekistan. Unlike Click,
Payme's Merchant API is an inbound JSON-RPC 2.0 protocol: Payme calls the merchant's
billing endpoint, and the merchant answers. Nothing in the SDK can hide that
inversion, so `@payuzs/payme` ships a protocol handler plus a storage contract, not
just an HTTP client.

This spec defines a package a merchant can mount on any Node/edge runtime in a few
lines, with the transaction state machine, idempotency, auth, error envelope, and
12-hour timeout handled correctly — the parts integrators most often get wrong.

## 2. Goals & Non-Goals

### Goals

- A framework-agnostic `PaymeMerchantHandler` that implements all documented
  Merchant API methods: `CheckPerformTransaction`, `CreateTransaction`,
  `PerformTransaction`, `CancelTransaction`, `CheckTransaction`, `GetStatement`,
  `SetFiscalData`.
- Correct JSON-RPC 2.0 envelopes, HTTP 200 on every response, request-id echo,
  and Payme's error codes and localized messages.
- A storage contract (`PaymeTransactionStore`) with an in-memory reference
  implementation, so production behaviour is explicit rather than hidden.
- Checkout: build the `https://checkout.paycom.uz/base64(...)` link and the
  self-hosted form parameters.
- Phase 3 (0.3.0): Subscribe API client — card tokens and merchant-initiated
  receipts (invoices, one-click and recurring charges).
- Thin adapters for Express, Hono, Fastify, Next.js and Cloudflare Workers.

### Non-Goals

- Holding merchant funds or calling acquiring endpoints directly.
- A UI or payment-button renderer; Payme's checkout page owns that.
- Automatic reconciliation: `GetStatement` is served from the merchant store.
- Multi-currency beyond what Payme documents (UZS, amount in tiyin).

## 3. Protocol Facts (verified)

- Transport: HTTPS `POST`, body `Content-Type: text/json` or `application/json`.
- Envelope: `{ method, params, id }` in; `{ result, id }` or `{ error, id }` out.
- Auth: HTTP Basic. Payme uses login `Paycom` and the cashbox key as the password,
  i.e. `Authorization: Basic base64("Paycom:" + key)`. Wrong credentials →
  `-32504`.
- Amount: positive integer in **tiyin** (1 UZS = 100 tiyin).
- Time: Unix milliseconds.
- Transaction id: 24-character string assigned by Payme.
- States: `1` created, `2` performed, `-1` cancelled, `-2` cancelled after perform.
- Cancel reasons: `1` receiver missing/inactive, `2` debit processing error,
  `3` execution error, `4` timeout, `5` refund, `10` unknown.
- Timeout: an unpaid transaction is cancelled 12 hours (43 200 000 ms) after
  creation, state `-1`, reason `4`.
- Duplicate `CreateTransaction` / `PerformTransaction` / `CancelTransaction` calls
  must return the same answer as the first call.
- `GetStatement` is mandatory and must return every created transaction in
  `from <= time <= to`, ascending by creation time.

### Error codes

| Code              | Meaning                                                                        |
| ----------------- | ------------------------------------------------------------------------------ |
| `-32300`          | Method is not POST                                                             |
| `-32700`          | JSON parse error                                                               |
| `-32600`          | Missing/invalid RPC fields                                                     |
| `-32601`          | Method not found                                                               |
| `-32504`          | Insufficient privileges (auth)                                                 |
| `-32400`          | System/internal error                                                          |
| `-31001`          | Wrong amount                                                                   |
| `-31003`          | Transaction not found                                                          |
| `-31007`          | Cannot cancel, goods/services delivered                                        |
| `-31008`          | Operation impossible in current state                                          |
| `-31050`…`-31099` | Bad `account` input; `message` localized and `data` names the account subfield |
| `-32001`          | Fiscal receipt id not found                                                    |
| `-32602`          | Invalid fiscal params                                                          |

## 4. Package Layout

```
packages/payme/
  src/
    index.ts        # exports
    types.ts        # protocol types, states, reasons, account
    errors.ts       # PaymeRpcError, code table, localized messages
    handler.ts      # PaymeMerchantHandler (dispatch + methods)
    store.ts        # PaymeTransactionStore + PaymeMemoryStore
    checkout.ts     # PaymeCheckout URL/form builder
    subscribe.ts    # Phase 3: Subscribe API client
  tests/
    handler-*.test.ts
    checkout.test.ts
    store.test.ts
  package.json
```

Mirror `packages/click` conventions: zero runtime deps, `sideEffects: false`,
dual ESM/CJS, `vp pack`.

## 5. Handler Design

### 5.1 Construction

```ts
const handler = new PaymeMerchantHandler({
  key: process.env.PAYME_KEY!,
  store: new PaymeMemoryStore(), // or a DB-backed implementation
  locale: "uz", // default error language
  onOrderPaid: async (ctx) => {
    /* mark order paid */
  },
  onOrderCancelled: async (ctx) => {
    /* mark order cancelled */
  },
});

const response = await handler.handle(rawBody, requestHeaders);
// plain object; adapter serialises it
```

`handle(body, headers)`:

1. Reject non-POST at the adapter level (`-32300`).
2. Parse JSON; on failure `-32700`.
3. Check Basic auth in constant time; on failure `-32504`.
4. Validate `method`/`params`/`id`; unknown method → `-32601`, bad shape → `-32600`.
5. Dispatch, catching unknown failures as `-32400`.
6. Always return the envelope with the original `id`.

### 5.2 Store contract

```ts
interface PaymeTransaction {
  id: string; // Payme id, unique
  time: number; // Payme creation time (ms)
  amount: number; // tiyin
  account: Record<string, string>;
  createTime: number;
  performTime: number;
  cancelTime: number;
  transaction: string; // merchant-side reference
  state: 1 | 2 | -1 | -2;
  reason: number | null;
  receivers?: PaymeReceiver[];
}

interface PaymeStore {
  getOrder(account: Record<string, string>): Promise<PaymeOrder | undefined>;
  getTransaction(paymeId: string): Promise<PaymeTransaction | undefined>;
  getActiveTransaction(account: Record<string, string>): Promise<PaymeTransaction | undefined>;
  /** Atomically inserts if no active (`state === 1`) transaction exists for `tx.account`; returns false on conflict. */
  createTransaction(tx: PaymeTransaction): Promise<boolean>;
  /** Atomically transitions `tx` only when stored state matches `expectedState`; returns false on conflict. */
  updateTransaction(tx: PaymeTransaction, expectedState: PaymeTransactionState): Promise<boolean>;
  listTransactions(from: number, to: number): Promise<PaymeTransaction[]>;
  saveFiscalData(paymeId: string, type: "PERFORM" | "CANCEL", data: PaymeFiscalData): Promise<void>;
}

interface PaymeOrder {
  id: string;
  amount: number; // tiyin, must match the transaction
  account: Record<string, string>;
  status: "pending" | "paid" | "cancelled";
  delivered?: boolean;
}
```

Store requirements documented in JSDoc:

- Unique constraint on `transaction.id` and partial unique constraint on active (`state === 1`) transaction per `account` enforced atomically by `createTransaction`.
- Atomic compare-and-set on state transitions (`updateTransaction(tx, expectedState)` returning `boolean` so concurrent perform/cancel cannot both succeed).
- `listTransactions` filters on the **Payme** `time`, not the merchant create time.

### 5.3 Method behaviour

**CheckPerformTransaction** — order exists and is payable, `amount === order.amount`.
Success: `{ allow: true }` (optional `additional`, `detail`). Wrong amount →
`-31001`. Missing order → `-31050`…`-31099` with `data` naming the account field
and a localized `message`.

**CreateTransaction** — if `id` exists, check timeout (if expired, `-31008`) and verify
`state === 1` and stored order/amount still match, then return the stored result
(idempotent). Otherwise check order/amount (`CheckPerformTransaction` rules); if another
active transaction exists for the account (enforced atomically by `createTransaction`) →
`-31008`. Otherwise create with state `1`, `createTime = now`, `transaction = store sequence`.

**PerformTransaction** — unknown → `-31003`; already `2` → return stored result;
`-1`/`-2` or timed out → `-31008`; otherwise atomically CAS `1 → 2` with
`performTime = now`, then invoke `onOrderPaid` (callbacks must be idempotent; if
`onOrderPaid` throws, propagate or queue via durable outbox so Payme retries without
double-transitioning).

**CancelTransaction** — unknown → `-31003`; already cancelled → return stored;
delivered order (`order.delivered === true`) → `-31007`; otherwise atomically CAS
`2 → -2` or `1 → -1` with `cancelTime = now` and `reason = params.reason`, then invoke
idempotent `onOrderCancelled` (with retry/outbox safety on failure).

**CheckTransaction** — return `create_time`, `perform_time`, `cancel_time`,
`transaction`, `state`, `reason` (and `receivers` when present).

**GetStatement** — `{ transactions: [...] }`, ascending, from `from` to `to`.

**SetFiscalData** — store `PERFORM` or `CANCEL` data separately; unknown id
→ `-32001`, invalid params → `-32602`, success `{ success: true }`.

### 5.4 Timeout handling

A helper `expireIfNeeded(tx, now)` runs on every read of a `state === 1`
transaction: if `now - tx.time >= 43_200_000`, atomically transition to `-1`,
reason `4`, `cancelTime = now`, and persist via `updateTransaction(expired, 1)`. This keeps `CheckTransaction` and `GetStatement`
consistent even if Payme never calls `CancelTransaction`.

## 6. Checkout Builder

```ts
// Minimal form matching Payme's documented Base64 fixture:
PaymeCheckout.buildUrl({
  merchantId: "587f72c72cac0d162c722ae2",
  amount: 500, // tiyin
  account: { order_id: "197" },
});
// Optional parameters: lang ("uz" | "ru" | "en"), returnUrl ("https://shop.uz/payme/:transaction"),
// callbackTimeout (15000), currency ("860") are appended to the encoded payload when provided.
// https://checkout.paycom.uz/base64(m=...;ac.order_id=197;a=500;l=uz;c=...;ct=15000;cr=860)
```

Rules:

- Keys: `m`, `ac.<field>`, `a`, `l`, `c`, `ct`, `cr`; joined with `;`.
- The payload is Base64 of the UTF-8 string, then URL-prefixed.
- `PaymeCheckout.buildFormParams()` returns the same data as a flat object for a
  self-hosted POST form (`merchant`, `amount`, `account[field]`, `lang`, `callback`,
  `callback_timeout`, `description`, base64 `detail`).
- Accepts `:transaction` and `:account.<field>` placeholders in `returnUrl` verbatim.
- Validates positive integer tiyin and non-empty account.

## 7. Subscribe API (0.3.0)

Merchant-initiated client, separate module so the inbound handler stays small.

- `cards.create`, `cards.get_verify_code`, `cards.verify` (client-side),
  `cards.check`, `cards.remove` (server-side).
- `receipts.create`, `receipts.pay`, `receipts.send`, `receipts.cancel`,
  `receipts.check`, `receipts.get`, `receipts.get_all`,
  `receipts.set_fiscal_data`.
- Same Basic auth, JSON-RPC envelope, timeout and error handling as the handler;
  reuse `PaymeRpcClient` internally.
- Receipt states and hold behaviour modelled per the official "Состояния чека" and
  "Холдирование" pages.

## 8. Testing

- Unit: every method's success, idempotent repeat, wrong amount, missing order,
  wrong state, timeout transition, auth failure, malformed JSON, unknown method.
- Contract fixtures copied from the official sandbox scenarios:
  1. create + cancel unconfirmed,
  2. create + perform + cancel performed.
- Checkout: exact URL for the documented example
  (`https://checkout.paycom.uz/bT01ODdmNzJjNzJjYWMwZDE2MmM3MjJhZTI7YWMub3JkZXJfaWQ9MTk3O2E9NTAw`).
- No network calls in unit tests; `fetch` is mocked exactly as in `@payuzs/click`.

## 9. Docs

- `providers/payme.mdx` (+ ru, uz): protocol overview, endpoint setup in the Payme
  cabinet, quickstart with Express and Hono, sandbox checklist.
- `reference/payme-merchant.md` (+ ru, uz): handler, store contract, error table.
- README (+ UZ, RU) short example.

## 10. Risks

| Risk                                                                     | Mitigation                                                                                                  |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Basic-auth login may be a cashbox-specific login, not literally `Paycom` | Make the login configurable (`username`, default `"Paycom"`); verify in sandbox before docs claim otherwise |
| Payme retries aggressively on non-200                                    | Always answer HTTP 200 with a valid RPC envelope                                                            |
| Store implementations may race on perform/cancel                         | Document atomic transitions; memory store mutexes per transaction id                                        |
| Fiscalization is optional and easy to skip                               | Handler exposes `SetFiscalData`; docs mark it optional but supported                                        |
| Localized error text must exist in ru/uz/en                              | Ship the full message table; allow overrides                                                                |

## 11. Acceptance

- `@payuzs/payme` builds and passes `vp check`/`vp test`.
- Sandbox runbook (manual, documented): wrong auth → `-32504`; wrong amount →
  `-31001`; unknown account → `-31050`…; duplicate create/perform returns identical
  results; cancel after perform returns `-2`.
- Example app under `examples/express` mounts the handler on `/payme` and passes the
  sandbox scenarios.
- Docs exist in all three languages.
