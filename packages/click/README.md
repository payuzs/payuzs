# @payuzs/click

Zero-dependency TypeScript/JavaScript SDK for [Click](https://click.uz/): checkout URLs, return parameter parsing, Prepare/Complete/Cancel webhook verification, Merchant API payments, invoices, card tokens, fiscalization, and CLICK Pass.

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

## Merchant API

Set `merchantUserId` in the client config. Every method signs the
`Auth: <merchantUserId>:<sha1(timestamp + secretKey)>:<timestamp>` header and returns
Click's raw `{ error_code, error_note, ... }` envelope, so use `isClickSuccess`:

```ts
import { isClickSuccess } from "@payuzs/click";

const invoice = await click.createInvoice({
  amount: 50000,
  phoneNumber: "998901234567",
  merchantTransId: "order_1001",
});
if (isClickSuccess(invoice)) {
  console.log(invoice.invoice_id);
}

const token = await click.createCardToken({
  cardNumber: "8600123412341234",
  expireDate: "0526",
  temporary: true,
});
await click.verifyCardToken({ cardToken: token.card_token!, smsCode: "123456" });
await click.payWithCardToken({
  cardToken: token.card_token!,
  amount: 50000,
  transactionParameter: "order_1002",
});
```

| Area          | Methods                                                                     |
| ------------- | --------------------------------------------------------------------------- |
| Payments      | `checkTransaction`, `refundTransaction`                                     |
| Invoices      | `createInvoice`, `getInvoiceStatus`                                         |
| Card tokens   | `createCardToken`, `verifyCardToken`, `payWithCardToken`, `deleteCardToken` |
| Fiscalization | `submitFiscalItems`, `submitFiscalQrCode`, `getFiscalData`                  |
| CLICK Pass    | `clickPassPayment`, `confirmClickPassPayment`, `setClickPassConfirmation`   |

## Documentation & Examples

- **Website (EN / UZ / RU):** https://payuzs.github.io/providers/click
- **Framework examples:** [`examples/`](https://github.com/payuzs/payuzs/tree/main/examples) (`express`, `hono`, `fastify`, `nestjs`, `nextjs`, `telegram-grammy`, `cloudflare-worker`)
- **Repository:** https://github.com/payuzs/payuzs
- **License:** [MIT](LICENSE)
