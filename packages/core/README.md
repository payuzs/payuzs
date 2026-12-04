# @payuzs/core

Shared zero-dependency primitives for the [`payuzs`](https://github.com/payuzs/payuzs) SDK: cryptographic helpers (`md5`, `sha1`, `sha256`, `hmacSha256`), error hierarchy (`PayuzsError`, `PayuzsApiError`, `PayuzsSignatureError`), `PayuzsHttpClient`, and shared gateway/webhook contracts.

## Installation

```bash
npm install @payuzs/core
```

_(Most users should install the umbrella [`@payuzs/sdk`](https://www.npmjs.com/package/@payuzs/sdk) package and import from `@payuzs/sdk/core`.)_

## Usage

```ts
import { PayuzsHttpClient, hmacSha256, md5 } from "@payuzs/core";

const http = new PayuzsHttpClient({
  baseUrl: "https://api.example.uz",
  timeoutMs: 15000,
});

const digest = md5("sample-payload");
const hmac = await hmacSha256("demo_secret", "sample-payload");
```

## Documentation

- **Website (EN / UZ / RU):** https://payuzs.github.io/
- **Repository:** https://github.com/payuzs/payuzs
- **License:** [MIT](LICENSE)
