import { md5 } from "@payuzs/sdk";
import { describe, expect, it } from "vite-plus/test";
import { createWorker } from "../src/index.js";

describe("Cloudflare Worker Click Integration", () => {
  const serviceId = "12345";
  const secretKey = "demo_secret";
  const worker = createWorker({
    CLICK_SERVICE_ID: serviceId,
    CLICK_MERCHANT_ID: "67890",
    CLICK_SECRET_KEY: secretKey,
  });

  it("generates a checkout URL on GET /api/click/checkout", async () => {
    const req = new Request(
      "https://worker.example.uz/api/click/checkout?orderId=edge_1&amount=75000",
    );
    const res = await worker.fetch(req);

    expect(res.status).toBe(200);
    const data = (await res.json()) as { url: string };
    expect(data.url).toContain("https://my.click.uz/services/pay");
    expect(data.url).toContain("transaction_param=edge_1");
  });

  it("handles Prepare (Action 0) via Web Request", async () => {
    const signTime = "2026-11-25 12:00:00";
    const signString = md5(`4001${serviceId}${secretKey}edge_1500000${signTime}`);

    const req = new Request("https://worker.example.uz/api/click/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        click_trans_id: 4001,
        service_id: serviceId,
        merchant_trans_id: "edge_1",
        amount: "50000",
        action: 0,
        error: 0,
        sign_time: signTime,
        sign_string: signString,
      }),
    });

    const res = await worker.fetch(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { error: number; merchant_prepare_id?: string };
    expect(data.error).toBe(0);
    expect(data.merchant_prepare_id).toBe("prep_edge_1");
  });

  it("handles Complete (Action 1) via form-urlencoded Web Request", async () => {
    const signTime = "2026-11-25 12:01:00";
    const signString = md5(`4001${serviceId}${secretKey}edge_1prep_edge_1500001${signTime}`);

    const form = new URLSearchParams({
      click_trans_id: "4001",
      service_id: serviceId,
      merchant_trans_id: "edge_1",
      merchant_prepare_id: "prep_edge_1",
      amount: "50000",
      action: "1",
      error: "0",
      sign_time: signTime,
      sign_string: signString,
    });

    const req = new Request("https://worker.example.uz/api/click/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });

    const res = await worker.fetch(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { error: number; merchant_confirm_id?: string };
    expect(data.error).toBe(0);
    expect(data.merchant_confirm_id).toBe("conf_edge_1");
  });
});
