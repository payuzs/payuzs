import { md5 } from "@payuzs/sdk";
import { NextRequest } from "next/server.js";
import { describe, expect, it } from "vite-plus/test";
import { GET as getCheckout } from "../src/app/api/click/checkout/route.js";
import { POST as postWebhook } from "../src/app/api/click/webhook/route.js";

describe("Next.js App Router Click Integration", () => {
  const serviceId = "12345";
  const secretKey = "demo_secret";

  it("generates a Click checkout URL via GET Route Handler", () => {
    const req = new NextRequest(
      "https://shop.example.uz/api/click/checkout?orderId=next_1&amount=90000",
    );
    const res = getCheckout(req);
    expect(res.status).toBe(200);
  });

  it("handles Prepare (Action 0) and Complete (Action 1) via POST Route Handler", async () => {
    const signTime = "2026-11-25 12:00:00";
    const prepareSign = md5(`7001${serviceId}${secretKey}next_1500000${signTime}`);

    const prepareReq = new NextRequest("https://shop.example.uz/api/click/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        click_trans_id: 7001,
        service_id: serviceId,
        merchant_trans_id: "next_1",
        amount: "50000",
        action: 0,
        error: 0,
        sign_time: signTime,
        sign_string: prepareSign,
      }),
    });

    const prepareRes = await postWebhook(prepareReq);
    expect(prepareRes.status).toBe(200);
    const prepareData = (await prepareRes.json()) as {
      error: number;
      merchant_prepare_id?: string;
    };
    expect(prepareData.error).toBe(0);
    expect(prepareData.merchant_prepare_id).toBe("prep_next_1");

    const completeSign = md5(`7001${serviceId}${secretKey}next_1prep_next_1500001${signTime}`);
    const completeReq = new NextRequest("https://shop.example.uz/api/click/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        click_trans_id: 7001,
        service_id: serviceId,
        merchant_trans_id: "next_1",
        merchant_prepare_id: "prep_next_1",
        amount: "50000",
        action: 1,
        error: 0,
        sign_time: signTime,
        sign_string: completeSign,
      }),
    });

    const completeRes = await postWebhook(completeReq);
    expect(completeRes.status).toBe(200);
    const completeData = (await completeRes.json()) as {
      error: number;
      merchant_confirm_id?: string;
    };
    expect(completeData.error).toBe(0);
    expect(completeData.merchant_confirm_id).toBe("conf_next_1");
  });
});
