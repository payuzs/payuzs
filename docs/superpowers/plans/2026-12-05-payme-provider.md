# `@payuzs/payme` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use `subagent-driven-development` or
> `executing-plans`. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Ship a correct Payme Business Merchant API handler and checkout builder,
then a Subscribe API client, as the second provider in the payuzs ecosystem.

**Architecture:** New zero-dependency package mirroring `@payuzs/click`: plain
TypeScript, `vp` toolchain, dual ESM/CJS. Inbound JSON-RPC handler + explicit store
contract; outbound Subscribe client in a separate module.

**Tech Stack:** TypeScript, Vite+ (`vp`), Vitest, Oxlint, Oxfmt.

**Spec:** [2026-12-05-payme-provider-design.md](../specs/2026-12-05-payme-provider-design.md)

---

## Global Constraints

- Always HTTP 200 with a valid JSON-RPC envelope; never a bare error status.
- Amounts are integers in tiyin; reject fractional input.
- Auth comparison is constant-time.
- Duplicate Create/Perform/Cancel must return the first result verbatim.
- No third-party runtime dependencies.
- Sources: <https://developer.help.paycom.uz/> (verified 2026-12-05). Do not guess
  fields.

## Review Focus

1. Idempotency under Payme's double-send behaviour.
2. 12-hour timeout applied on read paths, not only on `CancelTransaction`.
3. Atomic state transitions in the store contract.
4. Localized `message` object (`ru`, `uz`, `en`) on every business error.
5. `GetStatement` filters by Payme `time`, ascending, inclusive bounds.

## Tasks

### Task 1: Scaffold the package

**Files:** `packages/payme/package.json`, `tsconfig.json` (workspace default),
`packages/payme/src/index.ts`, `packages/sdk/src/index.ts`,
`packages/sdk/package.json`, `pnpm-workspace.yaml` (already globbed)

- [ ] Copy `packages/click/package.json` shape: name `@payuzs/payme`, version
      `0.1.0`, `sideEffects: false`, exports map, `vp pack src/index.ts --dts -f esm,cjs`.
- [ ] Add `@payuzs/payme` to `@payuzs/sdk` dependencies and re-export.
- [ ] `vp run build` produces dist for the empty entry.
- [ ] Commit `feat(payme): scaffold package`.

### Task 2: Types, errors, auth

**Files:** `packages/payme/src/types.ts`, `errors.ts`, `auth.ts`,
`tests/errors.test.ts`

- [ ] Define `PaymeState`, `PaymeReason`, `PaymeAccount`, `PaymeTransaction`,
      `PaymeOrder`, `PaymeReceiver`, `PaymeFiscalData`, request/response types for
      all seven methods.
- [ ] `PaymeRpcError` with `code`, localized `message`, optional `data`; full message
      table for `-32300`…`-32602`, `-31001`…`-31099`.
- [ ] `verifyBasicAuth(header, { username = "Paycom", key })` using a timing-safe
      compare; tests for wrong password, missing header, malformed base64.
- [ ] Commit `feat(payme): types, errors and auth`.

### Task 3: Store contract and reference store

**Files:** `packages/payme/src/store.ts`, `tests/store.test.ts`

- [ ] `PaymeStore` interface exactly as spec §5.2.
- [ ] `PaymeMemoryStore` with per-transaction async mutex, unique payme id, unique
      active transaction per account.
- [ ] Tests: duplicate id rejected, state transition CAS, statement bounds and order.
- [ ] Commit `feat(payme): transaction store contract`.

### Task 4: Handler — check, create, perform

**Files:** `packages/payme/src/handler.ts`, `tests/handler-create.test.ts`

- [ ] `handle(body, headers)` pipeline: parse → auth → validate → dispatch → envelope.
- [ ] `CheckPerformTransaction`: order lookup, amount equality, `allow: true`, error
      mapping with `data` naming the account field.
- [ ] `CreateTransaction`: idempotent replay, `-31008` on conflicting active
      transaction, state `1`.
- [ ] `PerformTransaction`: idempotent replay, `-31003`, `-31008`, state `2`,
      `onOrderPaid`.
- [ ] Tests cover happy path, repeat, wrong amount, missing account, conflicting tx.
- [ ] Commit `feat(payme): handler for check, create, perform`.

### Task 5: Handler — cancel, check, statement, fiscal

**Files:** `packages/payme/src/handler.ts`, `tests/handler-lifecycle.test.ts`

- [ ] `CancelTransaction`: `-31003`, `-31007`, `-2` after perform, reason passthrough.
- [ ] `CheckTransaction`: all timestamps, state, reason, receivers.
- [ ] `GetStatement`: ascending, inclusive, empty list.
- [ ] `SetFiscalData`: separate `PERFORM`/`CANCEL` records, `-32001`, `-32602`.
- [ ] Timeout helper applied on every read of a state-`1` transaction.
- [ ] Commit `feat(payme): cancel, check, statement, fiscal`.

### Task 6: Checkout builder

**Files:** `packages/payme/src/checkout.ts`, `tests/checkout.test.ts`

- [ ] `buildUrl` produces the documented Base64 link; exact-match test against
      `https://checkout.paycom.uz/bT01ODdmNzJjNzJjYWMwZDE2MmM3MjJhZTI7YWMub3JkZXJfaWQ9MTk3O2E9NTAw`.
- [ ] `buildFormParams` returns the POST-form field map, including base64 `detail`.
- [ ] Validate positive integer tiyin, non-empty account, supported `lang`.
- [ ] Commit `feat(payme): checkout link builder`.

### Task 7: Adapters and example

**Files:** `packages/payme/src/adapters/{express,fastify,hono,nextjs,cloudflare-workers}.ts`,
`packages/payme/tests/adapters.test.ts`, `examples/express/src/payme.ts`,
`examples/hono/src/payme.ts`, `examples/nextjs/src/app/api/payme/route.ts`, tests in each example

- [ ] Express adapter + example: mount `app.post("/payme", express.text({ type: "*/*" }), handler)` before any global `express.json()` middleware.
- [ ] Fastify, Hono, Next.js, and Cloudflare Workers adapters read the raw body and forward headers.
- [ ] Example store backed by an in-memory order list with one seeded order.
- [ ] Commit `feat(examples): Payme merchant endpoint`.

### Task 8: Subscribe API client (0.3.0)

**Files:** `packages/payme/src/subscribe.ts`, `tests/subscribe.test.ts`

- [ ] `PaymeSubscribeClient` with `cards.*` and `receipts.*` methods from the spec.
- [ ] Reuse auth, envelope, timeout, and error handling.
- [ ] Receipt state and hold enums per the official pages.
- [ ] Commit `feat(payme): subscribe API client`.

### Task 9: Docs (EN, UZ, RU) and sandbox runbook

**Files:** `payuzs.github.io/src/content/docs/providers/payme.mdx` (+ `ru/`, `uz/`),
`reference/payme-merchant.md` (+ `ru/`, `uz/`), `README*.md`, `ROADMAP`

- [ ] Provider page: cabinet setup, endpoint URL, quickstart, sandbox checklist.
- [ ] Reference: handler, store contract, error table, method-by-method fields.
- [ ] Update the roadmap row from Planned to Implemented.
- [ ] Commit `docs(payme): provider and reference pages`.

---

## Acceptance

- `pnpm run build && vp check && vp test` green.
- All two official sandbox scenarios pass against the example app (manual runbook
  recorded with dates).
- Error envelopes match the documented shapes byte-for-byte in tests.
- Docs in three languages; roadmap updated.
