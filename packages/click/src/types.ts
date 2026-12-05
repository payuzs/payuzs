/**
 * Click gateway callback and API status codes.
 *
 * `Success` is `0`; all errors are negative values, matching Click's protocol.
 */
export enum ClickErrorCode {
  /** Request succeeded. */
  Success = 0,
  /** Signature verification failed. */
  SignCheckFailed = -1,
  /** Incorrect payment amount. */
  IncorrectAmount = -2,
  /** Requested action is not supported. */
  ActionNotFound = -3,
  /** Transaction has already been paid. */
  AlreadyPaid = -4,
  /** User or order does not exist. */
  UserNotFound = -5,
  /** Transaction does not exist. */
  TransactionNotFound = -6,
  /** Failed to update the transaction or user state. */
  ErrorUpdate = -7,
  /** Malformed or invalid request from Click. */
  ErrorRequest = -8,
  /** Transaction was cancelled. */
  TransactionCanceled = -9,
}

/**
 * Click webhook action codes.
 */
export enum ClickAction {
  /** Prepare action: reserve funds and create a prepare ID. */
  Prepare = 0,
  /** Complete action: confirm the payment and create a confirm ID. */
  Complete = 1,
}

/**
 * Configuration for {@link ClickClient}.
 */
export interface ClickClientConfig {
  /** Click service ID. */
  serviceId: string;
  /** Click merchant ID. */
  merchantId: string;
  /** Click merchant secret key, used for API auth and webhook signatures. */
  secretKey: string;
  /** Merchant user ID required by the Click Merchant Shop API. */
  merchantUserId?: string;
  /** Click API base URL. Defaults to `"https://api.click.uz/v2/merchant"`. */
  baseUrl?: string;
  /** HTTP timeout in milliseconds. Defaults to `30000`. */
  timeoutMs?: number;
}

/**
 * Options for {@link ClickClient.generatePaymentUrl}.
 */
export interface ClickPaymentUrlOptions {
  /** Payment amount in Uzbek som (UZS). */
  amount: number;
  /** Merchant transaction ID identifying the order. */
  transactionParam: string;
  /** URL to return the user to after payment. Omitted when empty. */
  returnUrl?: string;
  /** When `true`, builds the `clickuz://` app checkout link instead of the web link. */
  appLink?: boolean;
  /** User ID in the merchant's system. Omitted when empty. */
  merchantUserId?: string;
  /** Restrict the payment page to a card network. Omitted when not set. */
  cardType?: "uzcard" | "humo";
  /** Communal payment parameter, when applicable. Omitted when empty. */
  communalParam?: string;
  /** Extra query parameters. Reserved keys are ignored when set here. */
  additionalParams?: Record<string, string | number>;
}

/**
 * Result of parsing Click return URL query parameters.
 */
export interface ClickReturnParams {
  /** Numeric `payment_id` value, when present and finite. */
  paymentId?: number;
  /** `merchant_trans_id` value, when present and non-empty. */
  merchantTransId?: string;
  /** All query parameters as received, unmodified. */
  rawParams: Record<string, string>;
}

/**
 * Parameters for {@link ClickClient.checkTransaction}.
 *
 * Provide `paymentId`, or `merchantTransId` to look the transaction up by
 * merchant ID and optional payment date.
 */
export interface ClickCheckTransactionParams {
  /** Click payment ID. Takes precedence over `merchantTransId` when set. */
  paymentId?: number;
  /** Merchant transaction ID used when `paymentId` is not provided. */
  merchantTransId?: string;
  /** Payment date in `YYYY-MM-DD` format; defaults to today's UTC date. */
  paymentDate?: string;
}

/**
 * Response from the Click transaction status endpoint.
 */
export interface ClickCheckTransactionResponse {
  /** Click status code. */
  error: ClickErrorCode;
  /** Human-readable status description. */
  error_note: string;
  /** Click payment ID, when available. */
  payment_id?: number;
  /** Click transaction status code, when available. */
  status?: number;
  /** Human-readable transaction status, when available. */
  status_note?: string;
}

/**
 * Parameters for {@link ClickClient.refundTransaction}.
 */
export interface ClickRefundParams {
  /** Click payment ID to reverse. */
  paymentId: number;
}

/**
 * Response from the Click payment reversal endpoint.
 */
export interface ClickRefundResponse {
  /** Click status code. */
  error: ClickErrorCode;
  /** Human-readable status description. */
  error_note: string;
  /** Click payment ID, when available. */
  payment_id?: number;
}

/**
 * Raw webhook payload sent by Click.
 *
 * Numeric fields are typed as `number | string` because Click may send them
 * either way depending on the request encoding.
 */
export interface ClickWebhookPayload {
  /** Click transaction ID. */
  click_trans_id: number | string;
  /** Click service ID. */
  service_id: number | string;
  /** Click payment document ID. */
  click_paydoc_id?: number | string;
  /** Merchant transaction ID. */
  merchant_trans_id: string;
  /** Prepare ID issued by the merchant; relevant for the complete action. */
  merchant_prepare_id?: number | string;
  /** Payment amount in Uzbek som (UZS). */
  amount: number | string;
  /** Action code, see {@link ClickAction}. */
  action: number | string;
  /** Status code, see {@link ClickErrorCode}. */
  error: number | string;
  /** Human-readable status description. */
  error_note?: string;
  /** Timestamp used in the signature. */
  sign_time: string;
  /** MD5 signature supplied by Click. */
  sign_string: string;
}

/**
 * Response returned to Click for a webhook request.
 */
export interface ClickWebhookResponse {
  /** Click transaction ID. */
  click_trans_id: number | string;
  /** Merchant transaction ID. */
  merchant_trans_id: string;
  /** Merchant prepare ID, when issued. */
  merchant_prepare_id?: number | string;
  /** Merchant confirm ID, when issued. */
  merchant_confirm_id?: number | string;
  /** Result code, see {@link ClickErrorCode}. */
  error: ClickErrorCode;
  /** Human-readable result description. */
  error_note: string;
}

/**
 * Context passed to the prepare callback of {@link ClickWebhookHandler}.
 */
export interface ClickPrepareContext {
  /** Click transaction ID. */
  clickTransId: number;
  /** Click service ID. */
  serviceId: string;
  /** Merchant transaction ID. */
  merchantTransId: string;
  /** Payment amount in Uzbek som (UZS). */
  amount: number;
  /** Timestamp used in the signature. */
  signTime: string;
  /** Full raw webhook payload. */
  rawPayload: ClickWebhookPayload;
}

/**
 * Context passed to the complete and cancel callbacks of {@link ClickWebhookHandler}.
 */
export interface ClickCompleteContext {
  /** Click transaction ID. */
  clickTransId: number;
  /** Click service ID. */
  serviceId: string;
  /** Merchant transaction ID. */
  merchantTransId: string;
  /** Merchant prepare ID from the prepare step, when present. */
  merchantPrepareId?: string;
  /** Payment amount in Uzbek som (UZS). */
  amount: number;
  /** Timestamp used in the signature. */
  signTime: string;
  /** Click error code; negative values indicate cancellation. */
  error?: number;
  /** Human-readable status description. */
  errorNote?: string;
  /** Full raw webhook payload. */
  rawPayload: ClickWebhookPayload;
}

/**
 * Value returned by a prepare callback on success.
 */
export interface ClickPrepareResult {
  /** Merchant prepare ID to return to Click. Must be non-empty. */
  merchantPrepareId: string;
}

/**
 * Value returned by a complete or cancel callback on success.
 */
export interface ClickCompleteResult {
  /** Merchant confirm ID to return to Click. Must be non-empty. */
  merchantConfirmId: string;
}

/**
 * Error code a webhook callback may return. Excludes {@link ClickErrorCode.Success}.
 */
export type ClickCallbackErrorCode = Exclude<ClickErrorCode, ClickErrorCode.Success>;

/**
 * Configuration for {@link ClickWebhookHandler}.
 */
export interface ClickWebhookConfig {
  /** Click service ID used to validate incoming payloads. */
  serviceId: string;
  /** Click merchant ID. */
  merchantId: string;
  /** Secret key used to verify webhook MD5 signatures. */
  secretKey: string;
  /**
   * Prepare callback. Return a prepare result on success, or an error code.
   * When omitted, prepare requests fail with {@link ClickErrorCode.ActionNotFound}.
   */
  onPrepare?: (ctx: ClickPrepareContext) => Promise<ClickPrepareResult | ClickCallbackErrorCode>;
  /**
   * Complete callback. Return a confirm result on success, or an error code.
   * When omitted, complete requests fail with {@link ClickErrorCode.ActionNotFound}.
   */
  onComplete?: (ctx: ClickCompleteContext) => Promise<ClickCompleteResult | ClickCallbackErrorCode>;
  /**
   * Optional cancellation callback invoked when a complete action arrives with a
   * negative error code. Return a confirm result, an error code, or nothing.
   */
  onCancel?: (
    ctx: ClickCompleteContext,
  ) => Promise<ClickCompleteResult | ClickCallbackErrorCode | void>;
}
