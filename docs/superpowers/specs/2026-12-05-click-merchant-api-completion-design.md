# Design Doc: Complete Click Coverage in `@payuzs/click`

- **Status**: Approved (owner go-ahead 2026-12-05)
- **Author**: MausBot (payuzs maintainer)
- **Date**: 2026-12-05
- **Scope**: `@payuzs/click` 0.2.0 — Merchant API, checkout links, CLICK Pass, fiscalization
- **Sources verified**: 2026-12-05

## 1. Intent & Context

`@payuzs/click` 0.1.1 covers one Click payment path: the checkout link, the Shop API
Prepare/Complete/Cancel callback, and three Merchant API reads (payment status,
status by merchant transaction ID, reversal). Merchants still cannot create an
invoice, tokenize a card, take a recurring payment, submit fiscal data, or take a
CLICK Pass payment from the SDK.

This spec closes every documented Click integration surface that does not require a
new credential type. After it lands, a merchant can build the whole Click customer
journey — invoice → pay → status → refund → fiscal receipt — plus card-on-file and
recurring charges, without hand-rolling HTTP calls.

## 2. Goals & Non-Goals

### Goals

- Cover the full Click Merchant API v2 request list, verified against
  <https://docs.click.uz/en/merchant-api/requests>:
  - Create invoice, check invoice status.
  - Check payment status, status by merchant transaction ID (already shipped).
  - Payment reversal (already shipped).
  - Create, verify, charge, and delete card tokens.
  - Submit fiscal items, submit a fiscal QR receipt, read fiscal data (OFD).
- Cover CLICK Pass: payment, confirm, enable/disable confirmation mode.
- Cover the Shop API callback completely (already shipped; keep behaviour).
- Add the checkout-link parameters the official payment-button reference documents
  but 0.1.1 omits: `merchant_user_id`, `card_type`, and amount formatting `N.NN`.
- Keep zero runtime dependencies, dual ESM/CJS build, Node 18+/Bun/Deno/Edge.

### Non-Goals

- Subscribe-style auto-debit that Click does not document on the merchant API page.
- XML request bodies (Click accepts `application/json` and `application/xml`; the SDK
  speaks JSON only).
- A hosted checkout UI or payment-button component.
- Card data storage. `createCardToken` passes card number and expiry straight to
  Click and never logs or persists them.
- Direct integration against Click's UZCARD/HUMO acquiring endpoints; those are
  behind Click onboarding, not public API.

### Anti-Goals

- Breaking existing method signatures or response shapes.
- Retrying non-idempotent POSTs inside the SDK.

## 3. Coverage Matrix

| Area                           | Endpoint                                                                      | 0.1.1 | 0.2.0                                                 |
| ------------------------------ | ----------------------------------------------------------------------------- | ----- | ----------------------------------------------------- |
| Checkout link (web + app)      | `https://my.click.uz/services/pay`, `clickuz://services/pay`                  | Yes   | Add `merchant_user_id`, `card_type`, 2-decimal amount |
| Shop API callback              | Prepare `action=0`, Complete `action=1`, cancel via negative error            | Yes   | Unchanged                                             |
| Invoice                        | `POST /v2/merchant/invoice/create`                                            | No    | Yes                                                   |
| Invoice status                 | `GET /v2/merchant/invoice/status/:service_id/:invoice_id`                     | No    | Yes                                                   |
| Payment status                 | `GET /v2/merchant/payment/status/:service_id/:payment_id`                     | Yes   | Unchanged                                             |
| Payment status by MTI          | `GET /v2/merchant/payment/status_by_mti/:service_id/:merchant_trans_id/:date` | Yes   | Unchanged                                             |
| Reversal                       | `DELETE /v2/merchant/payment/reversal/:service_id/:payment_id`                | Yes   | Unchanged                                             |
| Card token — create            | `POST /v2/merchant/card_token/request`                                        | No    | Yes                                                   |
| Card token — verify            | `POST /v2/merchant/card_token/verify`                                         | No    | Yes                                                   |
| Card token — charge            | `POST /v2/merchant/card_token/payment`                                        | No    | Yes                                                   |
| Card token — delete            | `DELETE /v2/merchant/card_token/:service_id/:card_token`                      | No    | Yes                                                   |
| Fiscal — items                 | `POST /v2/merchant/payment/ofd_data/submit_items`                             | No    | Yes                                                   |
| Fiscal — QR receipt            | `POST /v2/merchant/payment/ofd_data/submit_qrcode`                            | No    | Yes                                                   |
| Fiscal — read                  | `GET /v2/merchant/payment/ofd_data/:service_id/:payment_id`                   | No    | Yes                                                   |
| CLICK Pass — pay               | `POST /v2/merchant/click_pass/payment`                                        | No    | Yes                                                   |
| CLICK Pass — confirm           | `POST /v2/merchant/click_pass/confirm`                                        | No    | Yes                                                   |
| CLICK Pass — confirmation mode | `PUT` / `DELETE /v2/merchant/click_pass/confirmation/:service_id`             | No    | Yes                                                   |

## 4. Verified Wire Contracts

Base URL: `https://api.click.uz/v2/merchant`. Auth header on every call:

```
Auth: merchant_user_id:sha1(timestamp + secret_key):timestamp
```

`timestamp` is Unix seconds. Requests and responses are JSON. HTTP status codes are
semantic (200/201 OK, 400, 401, 403, 404, 406, 410, 500, 502) — a 4xx is a
`PayuzsApiError`, not a Click business error.

### 4.1 Invoice

```http
POST /invoice/create
{ "service_id": 12345, "amount": 10000, "phone_number": "998901234567", "merchant_trans_id": "order_123" }
```

Response: `{ error_code: 0, error_note: "Success", invoice_id: 1234567 }`.

```http
GET /invoice/status/:service_id/:invoice_id
```

Response: `{ error_code, error_note, invoice_status, invoice_status_note }`.
`invoice_status` is a signed integer; `-99` means deleted. The public doc does not
publish the full code table, so the SDK must return the raw values and expose a
`ClickInvoiceStatusNote` string, not invent an enum.

### 4.2 Card tokens

Create:

```http
POST /card_token/request
{ "service_id": 12345, "card_number": "8600123412341234", "expire_date": "0526", "temporary": 1 }
```

Response: `{ error_code, error_note, card_token, phone_number, temporary }`.
`temporary: 1` requests a single-use token; Click echoes a boolean in the response.

Verify:

```http
POST /card_token/verify
{ "service_id": 12345, "card_token": "token", "sms_code": 123456 }
```

Response: `{ error_code, error_note, card_number }` with a masked card number.

Charge:

```http
POST /card_token/payment
{ "service_id": 12345, "card_token": "token", "amount": 10000, "transaction_parameter": "order_123" }
```

Response: `{ error_code, error_note, payment_id, payment_status }`.

Delete:

```http
DELETE /card_token/:service_id/:card_token
```

Response: `{ error_code, error_note }`.

> **Upstream doc defect (recorded 2026-12-05):** the public `card_token/request`
> example omits the `Auth` header that every other Merchant API endpoint documents.
> Card tokenization is a merchant-authenticated operation, so the SDK sends `Auth`
> and the docs page will be cited in a Click support ticket. Do not ship an
> unauthenticated variant.

### 4.3 Fiscalization (OFD)

```http
POST /payment/ofd_data/submit_items
{
  "service_id": 12345,
  "payment_id": 987654321,
  "items": [ /* Item[] */ ],
  "received_ecash": 0,
  "received_cash": 0,
  "received_card": 100000
}
```

`items` must contain at least one item. Item required fields: `Name`, `SPIC`
(IKPU), `PackageCode`, `Price` (total, tiyin), `Amount` (quantity), `VAT` (tiyin),
`VATPercent`, `CommissionInfo` (with `TIN` or `PINFL`). Optional: `Barcode`,
`Labels`, `Units`, `GoodPrice`, `Discount`, `Other`.

```http
POST /payment/ofd_data/submit_qrcode
{ "service_id": 12345, "payment_id": 987654321, "qrcode": "https://ofd.soliq.uz/epi?..." }
```

Both return `{ error_code: 0, error_note: "Success" }`.

```http
GET /payment/ofd_data/:service_id/:payment_id
```

Returns `{ paymentId, qrCodeURL }` (note the camelCase keys — unlike every other
endpoint).

### 4.4 CLICK Pass

```http
POST /click_pass/payment
{ "service_id": 12345, "otp_data": "1234567415821", "amount": 500, "cashbox_code": "KASSA-1", "transaction_id": "12345" }
```

Response: `{ error_code, error_note, payment_id, payment_status, confirm_mode, card_type, processing_type, card_number, phone_number }`.
`payment_status`: `<0` error, `0` created, `1` processing, `2` success.

```http
POST /click_pass/confirm
{ "service_id": 12345, "payment_id": 1234567 }
```

`PUT /click_pass/confirmation/:service_id` enables confirmation mode;
`DELETE /click_pass/confirmation/:service_id` disables it. Unconfirmed CLICK Pass
payments auto-cancel after 30 seconds. Status and reversal reuse the existing
payment endpoints.

### 4.5 Checkout link

Official parameters: `service_id`, `merchant_id`, `amount` (format `N.NN`),
`transaction_param`, optional `return_url`, `merchant_user_id`, `card_type`
(`uzcard` or `humo`). The app deep link keeps the same query string on
`clickuz://services/pay`.

0.1.1 serialises `amount` with `String(number)`, which can drop the required
decimals. 0.2.0 formats with `Number(amount).toFixed(2)` and rejects non-finite or
non-positive amounts with `PayuzsError`.

## 5. Design

### 5.1 Types (`packages/click/src/types.ts`)

New interfaces, one per request/response pair:

- `ClickInvoiceCreateParams`, `ClickInvoiceCreateResponse`
- `ClickInvoiceStatusResponse`
- `ClickCardTokenCreateParams`, `ClickCardTokenCreateResponse`
- `ClickCardTokenVerifyParams`, `ClickCardTokenVerifyResponse`
- `ClickCardTokenPaymentParams`, `ClickCardTokenPaymentResponse`
- `ClickCardTokenDeleteResponse`
- `ClickFiscalItem`, `ClickFiscalCommissionInfo`, `ClickFiscalSubmitItemsParams`,
  `ClickFiscalSubmitQrCodeParams`, `ClickFiscalSubmitResponse`, `ClickFiscalDataResponse`
- `ClickPassPaymentParams`, `ClickPassPaymentResponse`, `ClickPassConfirmParams`,
  `ClickPassConfirmResponse`, `ClickPassConfirmationModeResponse`

Except `ClickFiscalDataResponse` (`getFiscalData`, which returns `{ paymentId, qrCodeURL }`),
all response types carry `error_code: number` and `error_note: string` to match the
documented Merchant API envelope. They are plain data; throwing on `error_code !== 0`
would hide Click's invoice/CLICK Pass status codes, so envelope methods return the envelope
and expose `isClickSuccess(response)`.

`ClickPaymentUrlOptions` gains `merchantUserId?: string` and
`cardType?: "uzcard" | "humo"`.

### 5.2 Client (`packages/click/src/client.ts`)

Add one method per endpoint, all using the existing private `getAuthHeaders()`:

| Method                               | HTTP                                                  |
| ------------------------------------ | ----------------------------------------------------- |
| `createInvoice(params)`              | `POST /invoice/create`                                |
| `getInvoiceStatus(invoiceId)`        | `GET /invoice/status/{serviceId}/{invoiceId}`         |
| `createCardToken(params)`            | `POST /card_token/request`                            |
| `verifyCardToken(params)`            | `POST /card_token/verify`                             |
| `payWithCardToken(params)`           | `POST /card_token/payment`                            |
| `deleteCardToken(cardToken)`         | `DELETE /card_token/{serviceId}/{cardToken}`          |
| `submitFiscalItems(params)`          | `POST /payment/ofd_data/submit_items`                 |
| `submitFiscalQrCode(params)`         | `POST /payment/ofd_data/submit_qrcode`                |
| `getFiscalData(paymentId)`           | `GET /payment/ofd_data/{serviceId}/{paymentId}`       |
| `clickPassPayment(params)`           | `POST /click_pass/payment`                            |
| `confirmClickPassPayment(paymentId)` | `POST /click_pass/confirm`                            |
| `setClickPassConfirmation(enabled)`  | `PUT` / `DELETE /click_pass/confirmation/{serviceId}` |

Rules:

- `serviceId` always comes from client config; the caller cannot override it.
- Path segments are `encodeURIComponent`-escaped.
- `merchantUserId` missing → `PayuzsError` with the same message family as
  `checkTransaction`.
- Card number/expiry/SMS code are request bodies only; no logging, no retention.
- `submitFiscalItems` validates `items.length > 0` before the request and throws
  `PayuzsError` otherwise.
- `payWithCardToken` accepts `amount` in UZS and sends it as a number.

### 5.3 Exports

`packages/click/src/index.ts` and `packages/sdk/src/index.ts` re-export the new
types automatically via `export *`. A new export test asserts each new symbol is
importable from `@payuzs/sdk`.

### 5.4 Docs

Update, in all three languages:

- `payuzs.github.io/src/content/docs/providers/click.mdx` (+ `ru/`, `uz/`):
  coverage table and invoice/tokenization/fiscal/CLICK Pass quickstarts.
- `payuzs.github.io/src/content/docs/reference/click-client.md` (+ `ru/`, `uz/`):
  method reference.
- `README.md`, `README-UZ.md`, `README-RU.md`: package description and a short
  invoice + card-on-file example.

### 5.5 Versioning

`0.2.0` for `@payuzs/click`, `@payuzs/core`, `@payuzs/sdk`. Behaviour change:
checkout URL amounts now always have two decimals. No exports are removed.

## 6. Risks

| Risk                                                                        | Mitigation                                                                    |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Card token create is documented without `Auth`; Click may reject the header | Keep `Auth`; verify in sandbox; open a Click support ticket with the doc link |
| Invoice status codes are unpublished                                        | Return raw integers; no invented enum                                         |
| Fiscal field names are PascalCase and strict                                | Mirror the doc exactly; unit tests use the documented sample payloads         |
| CLICK Pass confirmation mode is service-wide                                | Method takes a boolean and documents the blast radius in JSDoc                |
| Amount formatting change alters generated URLs                              | Call it out in CHANGELOG and test both web and app links                      |

## 7. Acceptance

- `vp check && vp test && vp build` pass in the workspace.
- Unit tests cover every new method: URL, method, auth header, body, response
  parsing, and the missing-`merchantUserId` guard.
- A request-capture test proves card data appears only in the outgoing body.
- Docs build passes and all three languages list the same coverage matrix.
