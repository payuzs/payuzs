[English](README.md) | [O'zbekcha](README-UZ.md) | [Русский](README-RU.md)

# payuzs

O'zbekiston to'lov tizimlari va Banking-as-a-Service (BaaS) API'lari uchun yagona, tashqi bog'liqliklarsiz TypeScript/JavaScript SDK.

## Paketlar

| Paket           | Tavsifi                                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `@payuzs/sdk`   | Asosiy yordamchilar va provayder adapterlarini birlashtiruvchi paket (`@payuzs/sdk`, `@payuzs/sdk/click`, `@payuzs/sdk/core`) |
| `@payuzs/click` | To'liq Click mijozi: to'lov havolalari, Shop API webhook'lari, invoicelar, karta tokenlari, fiskalizatsiya va CLICK Pass      |
| `@payuzs/core`  | Umumiy xato turlari, HTTP mijoz, kriptografik yordamchilar va asosiy interfeyslar                                             |

## Tez boshlash (Click)

```bash
npm install @payuzs/sdk
```

```ts
import { ClickClient, ClickErrorCode, ClickWebhookHandler } from "@payuzs/sdk";

const click = new ClickClient({
  serviceId: "12345",
  merchantId: "67890",
  secretKey: "demo_secret",
  merchantUserId: "11111", // faqat Merchant Shop API so'rovlari uchun kerak
});

// 1. To'lov sahifasi havolasini yaratish
const paymentUrl = click.generatePaymentUrl({
  amount: 50000,
  transactionParam: "order_1001",
  returnUrl: "https://example.com/payment/return",
});

// 2. Click Prepare / Complete webhook'larini qayta ishlash
const webhook = new ClickWebhookHandler({
  serviceId: "12345",
  merchantId: "67890",
  secretKey: "demo_secret",
  onPrepare: async (ctx) => {
    // Muvaffaqiyat qaytarishdan oldin buyurtma mavjudligini va aniq ctx.amount qiymatini tekshiring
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

Freymvork misollarini [`examples/`](examples) papkasida ko'ring ([`express`](examples/express), [`hono`](examples/hono), [`fastify`](examples/fastify), [`nestjs`](examples/nestjs), [`nextjs`](examples/nextjs), [`telegram-grammy`](examples/telegram-grammy), [`cloudflare-worker`](examples/cloudflare-worker)).

## Click qamrovi

| Soha                  | Metodlar                                                                    |
| --------------------- | --------------------------------------------------------------------------- |
| To'lov havolalari     | `generatePaymentUrl` (web + `clickuz://`), `parseReturnParams`              |
| Shop API webhook'lari | `ClickWebhookHandler` — Prepare / Complete / Cancel va MD5 imzo tekshiruvi  |
| Merchant API          | `checkTransaction`, `refundTransaction`                                     |
| Invoicelar            | `createInvoice`, `getInvoiceStatus`                                         |
| Karta tokenlari       | `createCardToken`, `verifyCardToken`, `payWithCardToken`, `deleteCardToken` |
| Fiskalizatsiya (OFD)  | `submitFiscalItems`, `submitFiscalQrCode`, `getFiscalData`                  |
| CLICK Pass            | `clickPassPayment`, `confirmClickPassPayment`, `setClickPassConfirmation`   |

Merchant API metodlari uchun klient sozlamasida `merchantUserId` kerak. `getFiscalData`
(`{ paymentId, qrCodeURL }` qaytaradi) dan tashqari barcha metodlar Click'ning
asl `{ error_code, error_note, ... }` javobini qaytaradi; tekshirish uchun
`isClickSuccess(response)` dan foydalaning.

### Invoicelar va saqlangan kartalar

```ts
// Click mijoz telefoniga yuboradigan invoice yarating
const invoice = await click.createInvoice({
  amount: 50000,
  phoneNumber: "998901234567",
  merchantTransId: "order_1001",
});

// Kartani bir marta tokenlashtirib, keyin rekvizitlarsiz yechib oling
const token = await click.createCardToken({
  cardNumber: "8600123412341234",
  expireDate: "0526",
  temporary: false,
});
await click.verifyCardToken({ cardToken: token.card_token!, smsCode: "123456" });
const charge = await click.payWithCardToken({
  cardToken: token.card_token!,
  amount: 50000,
  transactionParameter: "order_1002",
});
```

## Ishlab chiqish

```bash
pnpm install
pnpm run build   # @payuzs/* paketlari uchun ESM, CJS va .d.ts yig'ish (check/test dan oldin kerak)
pnpm run check   # Vite+ (vp check) orqali format, lint va typecheck
pnpm run test    # unit va integratsiya testlari (vp test)
```

## Hujjat tillari

- **Ingliz tili (asosiy):** [README.md](README.md)
- **O'zbek tili:** [README-UZ.md](README-UZ.md)
- **Rus tili:** [README-RU.md](README-RU.md)

## Hissa qo'shish va xavfsizlik

- Pull request ochishdan oldin [Hissa qo'shish qo'llanmasi](https://github.com/payuzs/.github/blob/main/CONTRIBUTING-UZ.md) bilan tanishing.
- Xavfsizlik zaifliklarini [Xavfsizlik siyosati](https://github.com/payuzs/.github/blob/main/SECURITY.md) bo'yicha yopiq tarzda xabar qiling.
- [MIT litsenziyasi](LICENSE) asosida tarqatiladi.
