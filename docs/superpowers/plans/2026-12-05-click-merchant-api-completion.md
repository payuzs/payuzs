# Click Merchant API Completion — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use `subagent-driven-development` or
> `executing-plans`. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make `@payuzs/click` cover every documented Click integration surface:
invoices, card tokens, fiscalization, CLICK Pass, and the full checkout-link
parameters.

**Architecture:** Extend the existing zero-dependency `ClickClient` with one method
per endpoint, all reusing `getAuthHeaders()` and `PayuzsHttpClient`. Responses are
plain data envelopes (`error_code`, `error_note`); no throwing on business errors.
Backward compatible; one documented behaviour change (2-decimal checkout amounts).

**Tech Stack:** TypeScript, Vite+ (`vp`), Vitest, Oxlint, Oxfmt.

**Spec:** [2026-12-05-click-merchant-api-completion-design.md](../specs/2026-12-05-click-merchant-api-completion-design.md)

---

## Global Constraints

- Zero third-party runtime dependencies. `@payuzs/click` depends only on `@payuzs/core`.
- `vp check && vp test && vp build` must pass before the PR leaves draft.
- No card data in logs, errors, or test snapshots; assert it appears only in the
  outgoing request body.
- Never invent endpoints or fields beyond
  <https://docs.click.uz/en/merchant-api/requests> (verified 2026-12-05).
- Keep existing method signatures; only additive type changes.

## Review Focus

1. `serviceId` always comes from config, never from the caller.
2. Missing `merchantUserId` throws before any network call.
3. Card number, expiry, and SMS code never appear in error messages.
4. Fiscal payload field names are PascalCase exactly as documented.
5. Checkout amount formatting handles `0.1 + 0.2` and rejects non-finite values.

## Tasks

### Task 1: Types and checkout link parameters

**Files:** `packages/click/src/types.ts`, `packages/click/src/client.ts`,
`packages/click/tests/client.test.ts`

- [ ] Add `merchantUserId?: string` and `cardType?: "uzcard" | "humo"` to
      `ClickPaymentUrlOptions`.
- [ ] Add all request/response interfaces listed in the spec §5.1.
- [ ] In `generatePaymentUrl`, emit `merchant_user_id` and `card_type` when set, and
      format `amount` with `Number(amount).toFixed(2)`; throw `PayuzsError` for
      non-finite or `<= 0` amounts.
- [ ] Add `isClickSuccess(response: { error_code: number }): boolean`.
- [ ] Update the existing URL tests (`50000` → `50000.00`, `25000.5` → `25000.50`) and
      add coverage for the two new parameters and the invalid-amount guard.
- [ ] Run `vp test packages/click/tests/client.test.ts`; then commit.

### Task 2: Invoice endpoints

**Files:** `packages/click/src/client.ts`, `packages/click/tests/invoice.test.ts`

- [ ] `createInvoice({ amount, phoneNumber, merchantTransId })` → `POST /invoice/create`
      with `service_id` from config.
- [ ] `getInvoiceStatus(invoiceId)` → `GET /invoice/status/{serviceId}/{invoiceId}`.
- [ ] Tests: request URL/method/body/auth header; response passthrough including
      negative `invoice_status`; `merchantUserId` guard.
- [ ] Run tests; commit `feat(click): add invoice create and status`.

### Task 3: Card tokens

**Files:** `packages/click/src/client.ts`, `packages/click/tests/card-token.test.ts`

- [ ] `createCardToken({ cardNumber, expireDate, temporary? })` →
      `POST /card_token/request`.
- [ ] `verifyCardToken({ cardToken, smsCode })` → `POST /card_token/verify`.
- [ ] `payWithCardToken({ cardToken, amount, transactionParameter })` →
      `POST /card_token/payment`.
- [ ] `deleteCardToken(cardToken)` → `DELETE /card_token/{serviceId}/{cardToken}`.
- [ ] Tests assert `Auth` is sent on create (documented omission), path escaping for
      tokens, and that card data never lands in an error message.
- [ ] Run tests; commit `feat(click): add card token lifecycle`.

### Task 4: Fiscalization

**Files:** `packages/click/src/client.ts`, `packages/click/tests/fiscal.test.ts`

- [ ] `submitFiscalItems({ paymentId, items, receivedEcash?, receivedCash?, receivedCard? })`
      → `POST /payment/ofd_data/submit_items`; throw `PayuzsError` on empty `items`.
- [ ] `submitFiscalQrCode({ paymentId, qrcode })` → `POST /payment/ofd_data/submit_qrcode`.
- [ ] `getFiscalData(paymentId)` → `GET /payment/ofd_data/{serviceId}/{paymentId}`.
- [ ] Tests use the documented sample item payload and assert camelCase response keys
      for the read endpoint.
- [ ] Run tests; commit `feat(click): add OFD fiscalization`.

### Task 5: CLICK Pass

**Files:** `packages/click/src/client.ts`, `packages/click/tests/click-pass.test.ts`

- [ ] `clickPassPayment({ otpData, amount, cashboxCode?, transactionId? })` →
      `POST /click_pass/payment`.
- [ ] `confirmClickPassPayment(paymentId)` → `POST /click_pass/confirm`.
- [ ] `setClickPassConfirmation(enabled)` → `PUT` or `DELETE`
      `/click_pass/confirmation/{serviceId}`.
- [ ] JSDoc: confirmation mode is service-wide; unconfirmed payments expire after
      30 seconds.
- [ ] Tests for both PUT and DELETE branches.
- [ ] Run tests; commit `feat(click): add CLICK Pass`.

### Task 6: Exports, full verification, version

**Files:** `packages/sdk/tests/exports.test.ts`, `packages/*/package.json`

- [ ] Export test: every new type and method is importable from `@payuzs/sdk`.
- [ ] Run `vp check && vp test && vp build`.
- [ ] Bump `@payuzs/click`, `@payuzs/core`, `@payuzs/sdk` to `0.2.0`; update
      `scripts/check-release-versions.ts` expectations if any.
- [ ] Commit `chore(release): 0.2.0`.

### Task 7: Documentation (EN, UZ, RU)

**Files:** `payuzs.github.io/src/content/docs/providers/click.mdx` (+ `ru/`, `uz/`),
`reference/click-client.md` (+ `ru/`, `uz/`), `README*.md`

- [ ] Replace the coverage prose with the spec §3 matrix.
- [ ] Add quickstarts: invoice, card-on-file + recurring charge, fiscal receipt,
      CLICK Pass.
- [ ] Document the card-token `Auth` doc defect and the invoice status caveat.
- [ ] Keep the three languages structurally identical; Uzbek and Russian are
      translations, not summaries.
- [ ] Run the site build; commit `docs(click): complete merchant API coverage`.

---

## Acceptance

- New tests fail before implementation and pass after.
- `pnpm run build && vp check && vp test` green on a clean checkout.
- No `TODO` or unimplemented branch left in `packages/click/src`.
- PR body links the spec and lists the coverage matrix.
