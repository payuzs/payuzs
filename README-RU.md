[English](README.md) | [O'zbekcha](README-UZ.md) | [Русский](README-RU.md)

# payuzs

Единый TypeScript/JavaScript SDK без внешних зависимостей для платёжных шлюзов и Banking-as-a-Service (BaaS) API Узбекистана.

## Пакеты

| Пакет           | Описание                                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `@payuzs/sdk`   | Объединяющий пакет с реэкспортом базовых утилит и адаптеров (`@payuzs/sdk`, `@payuzs/sdk/click`, `@payuzs/sdk/core`) |
| `@payuzs/click` | Полный клиент Click: ссылки на оплату, webhook'и Shop API, инвойсы, токены карт, фискализация и CLICK Pass           |
| `@payuzs/core`  | Общие классы ошибок, HTTP-клиент, криптографические утилиты и базовые контракты                                      |

## Быстрый старт (Click)

```bash
npm install @payuzs/sdk
```

```ts
import { ClickClient, ClickErrorCode, ClickWebhookHandler } from "@payuzs/sdk";

const click = new ClickClient({
  serviceId: "12345",
  merchantId: "67890",
  secretKey: "demo_secret",
  merchantUserId: "11111", // требуется только для запросов Merchant Shop API
});

// 1. Генерация ссылки на оплату
const paymentUrl = click.generatePaymentUrl({
  amount: 50000,
  transactionParam: "order_1001",
  returnUrl: "https://example.com/payment/return",
});

// 2. Обработка webhook'ов Click Prepare / Complete
const webhook = new ClickWebhookHandler({
  serviceId: "12345",
  merchantId: "67890",
  secretKey: "demo_secret",
  onPrepare: async (ctx) => {
    // Всегда проверяйте существование заказа и точную сумму ctx.amount перед возвратом успеха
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

Готовые примеры для фреймворков находятся в [`examples/`](examples) ([`express`](examples/express), [`hono`](examples/hono), [`fastify`](examples/fastify), [`nestjs`](examples/nestjs), [`nextjs`](examples/nextjs), [`telegram-grammy`](examples/telegram-grammy), [`cloudflare-worker`](examples/cloudflare-worker)).

## Покрытие Click

| Область            | Методы                                                                        |
| ------------------ | ----------------------------------------------------------------------------- |
| Ссылки на оплату   | `generatePaymentUrl` (web + `clickuz://`), `parseReturnParams`                |
| Webhook'и Shop API | `ClickWebhookHandler` для Prepare / Complete / Cancel с проверкой MD5-подписи |
| Merchant API       | `checkTransaction`, `refundTransaction`                                       |
| Инвойсы            | `createInvoice`, `getInvoiceStatus`                                           |
| Токены карт        | `createCardToken`, `verifyCardToken`, `payWithCardToken`, `deleteCardToken`   |
| Фискализация (OFD) | `submitFiscalItems`, `submitFiscalQrCode`, `getFiscalData`                    |
| CLICK Pass         | `clickPassPayment`, `confirmClickPassPayment`, `setClickPassConfirmation`     |

Методам Merchant API нужен `merchantUserId` в конфигурации клиента. Все методы, кроме
`getFiscalData` (возвращает `{ paymentId, qrCodeURL }`), возвращают исходный конверт Click
`{ error_code, error_note, ... }`; проверяйте его через `isClickSuccess(response)`.

### Инвойсы и сохранённые карты

```ts
// Создайте инвойс, который Click отправит на телефон клиента
const invoice = await click.createInvoice({
  amount: 50000,
  phoneNumber: "998901234567",
  merchantTransId: "order_1001",
});

// Токенизируйте карту один раз, затем списывайте без её реквизитов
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

## Разработка

```bash
pnpm install
pnpm run build   # сборка ESM, CJS и .d.ts для @payuzs/* (нужна перед check/test)
pnpm run check   # форматирование, линтинг и проверка типов через Vite+ (vp check)
pnpm run test    # запуск unit- и интеграционных тестов (vp test)
```

## Языки документации

- **Английский (по умолчанию):** [README.md](README.md)
- **Узбекский:** [README-UZ.md](README-UZ.md)
- **Русский:** [README-RU.md](README-RU.md)

## Вклад в проект и безопасность

- Перед созданием Pull Request прочитайте [руководство контрибьютора](https://github.com/payuzs/.github/blob/main/CONTRIBUTING-RU.md).
- Сообщайте об уязвимостях приватно согласно [политике безопасности](https://github.com/payuzs/.github/blob/main/SECURITY.md).
- Распространяется по [лицензии MIT](LICENSE).
