# @payuzs/sdk

Unified, zero-dependency TypeScript/JavaScript SDK for Uzbekistan's payment gateways and Banking-as-a-Service (BaaS) APIs.

## Installation

```bash
npm install @payuzs/sdk
```

Subpath exports are also available for tree-shaking:

- `@payuzs/sdk` — umbrella re-exports
- `@payuzs/sdk/click` — Click checkout, webhooks, and Merchant Shop API
- `@payuzs/sdk/core` — shared crypto, HTTP client, errors, and contracts

## Quick Start (Click)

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
    const expectedAmount = 50000;
    if (ctx.merchantTransId === "invalid_order") {
      return ClickErrorCode.UserNotFound;
    }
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

## Documentation & Examples

- **Website (EN / UZ / RU):** https://payuzs.github.io/
- **Express & Hono examples:** [`examples/express`](https://github.com/payuzs/payuzs/tree/main/examples/express) and [`examples/hono`](https://github.com/payuzs/payuzs/tree/main/examples/hono)
- **Repository:** https://github.com/payuzs/payuzs
- **License:** [MIT](LICENSE)
