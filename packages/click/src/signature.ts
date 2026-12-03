import { md5 } from "@payuzs/core";
import { ClickAction, type ClickWebhookPayload } from "./types.js";

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= (a.codePointAt(i) ?? 0) ^ (b.codePointAt(i) ?? 0);
  }
  return diff === 0;
}

function isScalar(value: unknown): value is string | number {
  return typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
}

export function verifyClickSignature(payload: ClickWebhookPayload, secretKey: string): boolean {
  if (
    payload === null ||
    payload === undefined ||
    typeof payload !== "object" ||
    !isScalar(payload.click_trans_id) ||
    !isScalar(payload.service_id) ||
    typeof payload.merchant_trans_id !== "string" ||
    !isScalar(payload.action) ||
    typeof payload.sign_time !== "string" ||
    typeof payload.sign_string !== "string" ||
    payload.sign_string.trim() === "" ||
    !isScalar(payload.amount) ||
    String(payload.amount).trim() === ""
  ) {
    return false;
  }

  const action = Number(payload.action);
  if (
    action === ClickAction.Complete &&
    payload.merchant_prepare_id !== undefined &&
    !isScalar(payload.merchant_prepare_id)
  ) {
    return false;
  }
  const preparePart =
    action === ClickAction.Complete ? String(payload.merchant_prepare_id ?? "") : "";
  const expectedHash = payload.sign_string.trim().toLowerCase();

  const rawAmount = String(payload.amount);
  const matches = (amt: string) =>
    constantTimeEqual(
      md5(
        `${payload.click_trans_id}${payload.service_id}${secretKey}${payload.merchant_trans_id}${preparePart}${amt}${payload.action}${payload.sign_time}`,
      ).toLowerCase(),
      expectedHash,
    );

  if (matches(rawAmount)) {
    return true;
  }

  const num = Number(payload.amount);
  if (Number.isFinite(num)) {
    const fixed = num.toFixed(2);
    if (fixed !== rawAmount && matches(fixed)) {
      return true;
    }
    const unpadded = String(num);
    if (unpadded !== rawAmount && unpadded !== fixed && matches(unpadded)) {
      return true;
    }
  }

  return false;
}
