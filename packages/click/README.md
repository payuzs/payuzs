# @payuzs/click

Zero-dependency TypeScript/JavaScript SDK for [Click](https://click.uz/) checkout URLs, return parameter parsing, Prepare/Complete/Cancel webhook verification, and Merchant Shop API calls.

## Installation

```bash
npm install @payuzs/click
```

_(Or install [`@payuzs/sdk`](https://www.npmjs.com/package/@payuzs/sdk) and import from `@payuzs/sdk/click`.)_

## Quick Start

```ts
import { ClickClient, ClickErrorCode, ClickWebhookHandler } from "@payuzs/click";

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

- **Website (EN / UZ / RU):** https://payuzs.github.io/providers/click
- **Framework examples:** [`examples/`](https://github.com/payuzs/payuzs/tree/main/examples) (`express`, `hono`, `fastify`, `nestjs`, `nextjs`, `telegram-grammy`, `cloudflare-worker`)
- **Repository:** https://github.com/payuzs/payuzs
- **License:** [MIT](LICENSE)
