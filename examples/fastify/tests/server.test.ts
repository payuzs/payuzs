import { md5 } from "@payuzs/sdk";
import { afterAll, describe, expect, it } from "vite-plus/test";
import { createFastifyApp } from "../src/index.js";

describe("Fastify Click Integration", () => {
  const secretKey = "demo_secret";
  const serviceId = "12345";
  const app = createFastifyApp({ secretKey, serviceId });

  afterAll(async () => {
    await app.close();
  });

  it("generates a Click checkout URL", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/click/checkout?orderId=order_fast&amount=25000",
    });

    expect(res.statusCode).toBe(200);
    const body = res.json<{ url: string }>();
    expect(body.url).toContain("https://my.click.uz/services/pay");
    expect(body.url).toContain("transaction_param=order_fast");
    expect(body.url).toContain("amount=25000");
  });

  it("handles Prepare (Action 0) with application/x-www-form-urlencoded", async () => {
    const signTime = "2026-11-25 12:00:00";
    const signString = md5(`3001${serviceId}${secretKey}order_fast500000${signTime}`);

    const form = new URLSearchParams({
      click_trans_id: "3001",
      service_id: serviceId,
      merchant_trans_id: "order_fast",
      amount: "50000",
      action: "0",
      error: "0",
      sign_time: signTime,
      sign_string: signString,
    });

    const res = await app.inject({
      method: "POST",
      url: "/api/click/webhook",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: form.toString(),
    });

    expect(res.statusCode).toBe(200);
    const data = res.json<{ error: number; merchant_prepare_id?: string }>();
    expect(data.error).toBe(0);
    expect(data.merchant_prepare_id).toBe("prep_order_fast");
  });

  it("handles Complete (Action 1) with JSON", async () => {
    const signTime = "2026-11-25 12:01:00";
    const signString = md5(
      `3001${serviceId}${secretKey}order_fastprep_order_fast500001${signTime}`,
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/click/webhook",
      payload: {
        click_trans_id: 3001,
        service_id: serviceId,
        merchant_trans_id: "order_fast",
        merchant_prepare_id: "prep_order_fast",
        amount: "50000",
        action: 1,
        error: 0,
        sign_time: signTime,
        sign_string: signString,
      },
    });

    expect(res.statusCode).toBe(200);
    const data = res.json<{ error: number; merchant_confirm_id?: string }>();
    expect(data.error).toBe(0);
    expect(data.merchant_confirm_id).toBe("conf_order_fast");
  });
});
