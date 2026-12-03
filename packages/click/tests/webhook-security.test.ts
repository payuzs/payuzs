import { md5 } from "@payuzs/core";
import { describe, expect, it, vi } from "vite-plus/test";
import {
  type ClickCallbackErrorCode,
  ClickErrorCode,
  type ClickWebhookConfig,
  type ClickWebhookPayload,
} from "../src/types.js";
import { ClickWebhookHandler } from "../src/webhook.js";

describe("ClickWebhookHandler edge cases & security", () => {
  const secretKey = "test_secret_key";
  const serviceId = "12345";
  const merchantId = "67890";

  function createSignature(params: {
    click_trans_id: number | string;
    service_id: number | string;
    merchant_trans_id: string;
    merchant_prepare_id?: number | string;
    amount: number | string;
    action: number | string;
    sign_time: string;
  }): string {
    const preparePart =
      String(params.action) === "1" ? String(params.merchant_prepare_id ?? "") : "";
    const raw = `${params.click_trans_id}${params.service_id}${secretKey}${params.merchant_trans_id}${preparePart}${params.amount}${params.action}${params.sign_time}`;
    return md5(raw);
  }

  it("returns ErrorRequest (-8) instead of throwing on non-scalar amount", async () => {
    const handler = new ClickWebhookHandler({
      serviceId,
      merchantId,
      secretKey,
    });

    const response = await handler.handleRequest({
      click_trans_id: 112233,
      service_id: serviceId,
      merchant_trans_id: "order_1",
      amount: { toString: null } as unknown as string,
      action: 0,
      error: 0,
      sign_time: "2026-11-25 12:00:00",
      sign_string: "abc",
    });
    expect(response.error).toBe(ClickErrorCode.ErrorRequest);
  });

  it("rejects missing or non-zero positive error status before calling onComplete", async () => {
    const onComplete = vi.fn<NonNullable<ClickWebhookConfig["onComplete"]>>();
    const handler = new ClickWebhookHandler({
      serviceId,
      merchantId,
      secretKey,
      onComplete,
    });

    const basePayload = {
      click_trans_id: 112233,
      service_id: serviceId,
      merchant_trans_id: "order_1",
      merchant_prepare_id: "prep_999",
      amount: "50000",
      action: 1,
      sign_time: "2026-11-25 12:01:00",
      sign_string: "",
    };
    const sig = createSignature(basePayload);

    const missingErrRes = await handler.handleRequest({
      ...basePayload,
      sign_string: sig,
    } as unknown as ClickWebhookPayload);
    expect(missingErrRes.error).toBe(ClickErrorCode.ErrorRequest);

    const positiveErrRes = await handler.handleRequest({
      ...basePayload,
      error: 1,
      sign_string: sig,
    });
    expect(positiveErrRes.error).toBe(ClickErrorCode.ErrorRequest);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("surfaces error when onCancel rejects or returns an error code", async () => {
    const rejectingHandler = new ClickWebhookHandler({
      serviceId,
      merchantId,
      secretKey,
      onCancel: () => Promise.reject(new Error("db connection lost")),
    });

    const payload = {
      click_trans_id: 112233,
      service_id: serviceId,
      merchant_trans_id: "order_1",
      merchant_prepare_id: "prep_999",
      amount: "50000",
      action: 1,
      error: -5017,
      sign_time: "2026-11-25 12:05:00",
      sign_string: "",
    };
    payload.sign_string = createSignature(payload);

    const rejRes = await rejectingHandler.handleRequest(payload);
    expect(rejRes.error).toBe(ClickErrorCode.ErrorUpdate);
    expect(rejRes.error_note).toBe("Internal error");

    const errCodeHandler = new ClickWebhookHandler({
      serviceId,
      merchantId,
      secretKey,
      onCancel: () => Promise.resolve(ClickErrorCode.TransactionNotFound),
    });

    const errCodeRes = await errCodeHandler.handleRequest(payload);
    expect(errCodeRes.error).toBe(ClickErrorCode.TransactionNotFound);
  });

  it("rejects ClickErrorCode.Success returned without action ID and hides unexpected error messages", async () => {
    const successCodeHandler = new ClickWebhookHandler({
      serviceId,
      merchantId,
      secretKey,
      onPrepare: () => Promise.resolve(ClickErrorCode.Success as unknown as ClickCallbackErrorCode),
    });

    const preparePayload = {
      click_trans_id: 112233,
      service_id: serviceId,
      merchant_trans_id: "order_1",
      amount: "50000",
      action: 0,
      error: 0,
      sign_time: "2026-11-25 12:00:00",
      sign_string: "",
    };
    preparePayload.sign_string = createSignature(preparePayload);

    const res1 = await successCodeHandler.handleRequest(preparePayload);
    expect(res1.error).toBe(ClickErrorCode.ErrorUpdate);

    const throwingHandler = new ClickWebhookHandler({
      serviceId,
      merchantId,
      secretKey,
      onPrepare: () => Promise.reject(new Error("postgres://user:secret@db.internal/prod")),
    });

    const res2 = await throwingHandler.handleRequest(preparePayload);
    expect(res2.error).toBe(ClickErrorCode.ErrorUpdate);
    expect(res2.error_note).toBe("Internal error");
  });
});
