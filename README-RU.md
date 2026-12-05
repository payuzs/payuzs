[English](README.md) | [O'zbekcha](README-UZ.md) | [Русский](README-RU.md)

# payuzs

Единый TypeScript/JavaScript SDK без внешних зависимостей для платёжных шлюзов и Banking-as-a-Service (BaaS) API Узбекистана.

## Пакеты

| Пакет           | Описание                                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `@payuzs/sdk`   | Объединяющий пакет с реэкспортом базовых утилит и адаптеров (`@payuzs/sdk`, `@payuzs/sdk/click`, `@payuzs/sdk/core`) |
| `@payuzs/click` | Клиент Click Merchant & Shop API, генерация ссылок на оплату, проверка подписи и обработчик webhook'ов               |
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
