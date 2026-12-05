[English](README.md) | [O'zbekcha](README-UZ.md) | [Русский](README-RU.md)

# payuzs

Unified, zero-dependency TypeScript/JavaScript SDK for Uzbekistan's payment gateways and Banking-as-a-Service (BaaS) APIs.

## Packages

| Package         | Description                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `@payuzs/sdk`   | Umbrella package re-exporting core helpers and provider adapters (`@payuzs/sdk`, `@payuzs/sdk/click`, `@payuzs/sdk/core`) |
| `@payuzs/click` | Click Merchant & Shop API client, checkout URL builder, signature verification, and webhook handler                       |
| `@payuzs/core`  | Shared error types, HTTP client, cryptographic helpers (`sha1`, `md5`, etc.), and contracts                               |

## Quick Start (Click)

```bash
npm install @payuzs/sdk
```

```ts
import { ClickClient, ClickErrorCode, ClickWebhookHandler } from "@payuzs/sdk";

const click = new ClickClient({
  serviceId: "12345",
  merchantId: "67890",
  secretKey: "demo_secret",
  merchantUserId: "11111", // required only for Merchant Shop API calls
});

// 1. Generate a checkout URL
const paymentUrl = click.generatePaymentUrl({
  amount: 50000,
  transactionParam: "order_1001",
  returnUrl: "https://example.com/payment/return",
});

// 2. Handle Click Prepare / Complete webhooks
const webhook = new ClickWebhookHandler({
  serviceId: "12345",
  merchantId: "67890",
  secretKey: "demo_secret",
  onPrepare: async (ctx) => {
    // Always verify order existence and exact amount before returning success
    if (ctx.merchantTransId === "invalid_order") {
      return ClickErrorCode.UserNotFound;
    }
    const expectedAmount = 50000;
    if (ctx.amount !== expectedAmount) {
      return ClickErrorCode.IncorrectAmount;
    }
    return { merchantPrepareId: `prep_${ctx.merchantTransId}` };
  },
  onComplete: async (ctx) => {
    return { merchantConfirmId: `conf_${ctx.merchantTransId}` };
  },
});
```

See working framework examples in [`examples/`](examples) ([`express`](examples/express), [`hono`](examples/hono), [`fastify`](examples/fastify), [`nestjs`](examples/nestjs), [`nextjs`](examples/nextjs), [`telegram-grammy`](examples/telegram-grammy), [`cloudflare-worker`](examples/cloudflare-worker)).

## Development

```bash
pnpm install
pnpm run build   # build ESM, CJS, and .d.ts bundles for @payuzs/* (required before check/test)
pnpm run check   # format, lint, and typecheck via Vite+ (vp check)
pnpm run test    # run unit & integration tests (vp test)
```

## Documentation Languages

- **English (default):** [README.md](README.md)
- **Uzbek:** [README-UZ.md](README-UZ.md)
- **Russian:** [README-RU.md](README-RU.md)

## Contributing & Security

- Please read the [Contributing Guide](https://github.com/payuzs/.github/blob/main/CONTRIBUTING.md) before opening a pull request.
- Report security issues privately according to our [Security Policy](https://github.com/payuzs/.github/blob/main/SECURITY.md).
- Licensed under the [MIT License](LICENSE).
