import { getClickErrorMessage } from "./errors.js";
import { ClickErrorCode, type ClickWebhookPayload, type ClickWebhookResponse } from "./types.js";

/**
 * Parses `application/x-www-form-urlencoded` text into a plain object.
 *
 * @param text - Form-encoded body.
 * @returns Key/value pairs; repeated keys keep the last value.
 */
export function parseFormUrlEncoded(text: string): Record<string, string> {
  const params = new URLSearchParams(text);
  const result: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

/**
 * Normalizes a webhook request into a Click payload object.
 *
 * Strings are parsed as JSON and fall back to form-urlencoded parsing. A `Request`
 * is parsed as form-urlencoded when its content type says so, otherwise as JSON.
 * Any other value is returned as-is.
 *
 * @param request - Raw payload object, `Request`, or request body string.
 * @returns The parsed payload.
 * @throws When a `Request` body cannot be parsed.
 */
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

/**
 * Type guard for a string with at least one character.
 */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

/**
 * Type guard for a finite number or a string that is not whitespace-only.
 */
export function isNonEmptyScalar(value: unknown): value is string | number {
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  if (typeof value === "string") {
    return value.trim() !== "";
  }
  return false;
}

/**
 * Type guard for a non-empty scalar that converts to a finite number.
 */
export function isValidNumberScalar(value: unknown): value is string | number {
  return isNonEmptyScalar(value) && Number.isFinite(Number(value));
}

/**
 * Extracts transaction IDs that are safe to echo back in an error response.
 *
 * Returns `0` and `""` for missing or invalid values instead of throwing.
 *
 * @param payload - Unvalidated webhook payload.
 * @returns The Click transaction ID (or `0`) and merchant transaction ID (or `""`).
 */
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

/**
 * Type guard for a payload containing all required Click webhook fields.
 *
 * Requires numeric `click_trans_id`, `amount`, `action`, and `error`; non-empty
 * `service_id`; non-empty string `merchant_trans_id`, `sign_time`, and
 * `sign_string`.
 */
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

/**
 * Normalizes an error code returned by a callback.
 *
 * `ClickErrorCode.Success` is not a valid error response, so it is mapped to
 * `ClickErrorCode.ErrorUpdate`. All other codes are returned unchanged.
 */
export function normalizeCallbackErrorCode(code: number): ClickErrorCode {
  return code === ClickErrorCode.Success ? ClickErrorCode.ErrorUpdate : (code as ClickErrorCode);
}

/**
 * Builds a successful Click webhook response.
 *
 * @param params - Transaction IDs and optional prepare/confirm IDs.
 * @returns A response with `error: ClickErrorCode.Success` and `error_note: "Success"`.
 */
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

/**
 * Builds an error Click webhook response.
 *
 * @param params - Transaction IDs, error code, optional note, and optional prepare ID.
 * @returns A response using `errorNote` when provided, otherwise the standard
 *   message for the error code.
 */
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
