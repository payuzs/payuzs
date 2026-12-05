import { md5 } from "@payuzs/sdk";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { createNestApp } from "../src/index.js";

describe("NestJS Click Integration", () => {
  let app: INestApplication;
  let baseUrl: string;
  const serviceId = "12345";
  const secretKey = "demo_secret";

  beforeAll(async () => {
    app = await createNestApp({ serviceId, secretKey });
    await app.listen(0, "127.0.0.1");
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  it("generates a Click checkout URL", async () => {
    const res = await globalThis.fetch(
      `${baseUrl}/api/click/checkout?orderId=order_nest&amount=60000`,
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { url: string };
    expect(data.url).toContain("https://my.click.uz/services/pay");
    expect(data.url).toContain("transaction_param=order_nest");
  });

  it("handles Prepare (Action 0) webhook", async () => {
    const signTime = "2026-11-25 12:00:00";
    const signString = md5(`6001${serviceId}${secretKey}order_nest500000${signTime}`);

    const res = await globalThis.fetch(`${baseUrl}/api/click/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        click_trans_id: 6001,
        service_id: serviceId,
        merchant_trans_id: "order_nest",
        amount: "50000",
        action: 0,
        error: 0,
        sign_time: signTime,
        sign_string: signString,
      }),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as { error: number; merchant_prepare_id?: string };
    expect(data.error).toBe(0);
    expect(data.merchant_prepare_id).toBe("prep_order_nest");
  });

  it("handles Complete (Action 1) webhook", async () => {
    const signTime = "2026-11-25 12:01:00";
    const signString = md5(
      `6001${serviceId}${secretKey}order_nestprep_order_nest500001${signTime}`,
    );

    const res = await globalThis.fetch(`${baseUrl}/api/click/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        click_trans_id: 6001,
        service_id: serviceId,
        merchant_trans_id: "order_nest",
        merchant_prepare_id: "prep_order_nest",
        amount: "50000",
        action: 1,
        error: 0,
        sign_time: signTime,
        sign_string: signString,
      }),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as { error: number; merchant_confirm_id?: string };
    expect(data.error).toBe(0);
    expect(data.merchant_confirm_id).toBe("conf_order_nest");
  });
});
