import { getClickErrorMessage } from "./errors.js";
import { ClickErrorCode, type ClickWebhookPayload, type ClickWebhookResponse } from "./types.js";

export function parseFormUrlEncoded(text: string): Record<string, string> {
  const params = new URLSearchParams(text);
  const result: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

export async function parseClickWebhookPayload(
  request: ClickWebhookPayload | Request | string,
): Promise<ClickWebhookPayload> {
  if (typeof request === "string") {
    try {
      return JSON.parse(request) as ClickWebhookPayload;
    } catch {
      return parseFormUrlEncoded(request) as unknown as ClickWebhookPayload;
    }
  }
  if (typeof Request !== "undefined" && request instanceof Request) {
    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
    if (contentType.includes("application/x-www-form-urlencoded")) {
      return parseFormUrlEncoded(await request.text()) as unknown as ClickWebhookPayload;
    }
    return (await request.json()) as ClickWebhookPayload;
  }
  return request as ClickWebhookPayload;
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

export function isNonEmptyScalar(value: unknown): value is string | number {
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  if (typeof value === "string") {
    return value.trim() !== "";
  }
  return false;
}

export function isValidNumberScalar(value: unknown): value is string | number {
  return isNonEmptyScalar(value) && Number.isFinite(Number(value));
}

export function extractSafeIds(payload: unknown): {
  clickTransId: number;
  merchantTransId: string;
} {
  if (typeof payload !== "object" || payload === null) {
    return { clickTransId: 0, merchantTransId: "" };
  }
  const record = payload as Record<string, unknown>;
  return {
    clickTransId: isValidNumberScalar(record.click_trans_id) ? Number(record.click_trans_id) : 0,
    merchantTransId: typeof record.merchant_trans_id === "string" ? record.merchant_trans_id : "",
  };
}

export function hasRequiredWebhookFields(payload: unknown): payload is ClickWebhookPayload {
  if (typeof payload !== "object" || payload === null) {
    return false;
  }
  const record = payload as Record<string, unknown>;
  return (
    isValidNumberScalar(record.click_trans_id) &&
    isNonEmptyScalar(record.service_id) &&
    typeof record.merchant_trans_id === "string" &&
    record.merchant_trans_id !== "" &&
    isValidNumberScalar(record.amount) &&
    isValidNumberScalar(record.action) &&
    isValidNumberScalar(record.error) &&
    typeof record.sign_time === "string" &&
    record.sign_time.trim() !== "" &&
    typeof record.sign_string === "string" &&
    record.sign_string.trim() !== ""
  );
}

export function normalizeCallbackErrorCode(code: number): ClickErrorCode {
  return code === ClickErrorCode.Success ? ClickErrorCode.ErrorUpdate : (code as ClickErrorCode);
}

export function buildSuccessResponse(params: {
  clickTransId: number | string;
  merchantTransId: string;
  merchantPrepareId?: number | string;
  merchantConfirmId?: number | string;
}): ClickWebhookResponse {
  const res: ClickWebhookResponse = {
    click_trans_id: params.clickTransId,
    merchant_trans_id: params.merchantTransId,
    error: ClickErrorCode.Success,
    error_note: "Success",
  };
  if (params.merchantPrepareId !== undefined) {
    res.merchant_prepare_id = params.merchantPrepareId;
  }
  if (params.merchantConfirmId !== undefined) {
    res.merchant_confirm_id = params.merchantConfirmId;
  }
  return res;
}

export function buildErrorResponse(params: {
  clickTransId: number | string;
  merchantTransId: string;
  error: ClickErrorCode;
  errorNote?: string;
  merchantPrepareId?: number | string;
}): ClickWebhookResponse {
  const res: ClickWebhookResponse = {
    click_trans_id: params.clickTransId,
    merchant_trans_id: params.merchantTransId,
    error: params.error,
    error_note: params.errorNote ?? getClickErrorMessage(params.error),
  };
  if (params.merchantPrepareId !== undefined) {
    res.merchant_prepare_id = params.merchantPrepareId;
  }
  return res;
}
