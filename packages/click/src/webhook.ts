import type { WebhookHandler } from "@payuzs/core";
import { ClickError } from "./errors.js";
import { verifyClickSignature } from "./signature.js";
import {
  ClickAction,
  type ClickCallbackErrorCode,
  type ClickCompleteContext,
  type ClickCompleteResult,
  ClickErrorCode,
  type ClickPrepareContext,
  type ClickPrepareResult,
  type ClickWebhookConfig,
  type ClickWebhookPayload,
  type ClickWebhookResponse,
} from "./types.js";
import {
  buildErrorResponse,
  buildSuccessResponse,
  extractSafeIds,
  hasRequiredWebhookFields,
  isNonEmptyScalar,
  isNonEmptyString,
  normalizeCallbackErrorCode,
  parseClickWebhookPayload,
} from "./webhook-utils.js";

/**
 * Handles Click prepare, complete, and cancel webhooks, always returning a Click-compatible response.
 */
export class ClickWebhookHandler implements WebhookHandler<
  ClickWebhookPayload,
  ClickWebhookResponse
> {
  /** Click service ID used to validate incoming payloads. */
  readonly serviceId: string;
  /** Click merchant ID. */
  readonly merchantId: string;
  /** Secret key used to verify webhook signatures. */
  readonly secretKey: string;
  private readonly onPrepare?: (
    ctx: ClickPrepareContext,
  ) => Promise<ClickPrepareResult | ClickCallbackErrorCode>;
  private readonly onComplete?: (
    ctx: ClickCompleteContext,
  ) => Promise<ClickCompleteResult | ClickCallbackErrorCode>;
  private readonly onCancel?: (
    ctx: ClickCompleteContext,
  ) => Promise<ClickCompleteResult | ClickCallbackErrorCode | void>;

  /** @param config - Click credentials and webhook callbacks. */
  constructor(config: ClickWebhookConfig) {
    this.serviceId = config.serviceId;
    this.merchantId = config.merchantId;
    this.secretKey = config.secretKey;
    this.onPrepare = config.onPrepare;
    this.onComplete = config.onComplete;
    this.onCancel = config.onCancel;
  }

  /** Builds a successful webhook response with optional prepare and confirm IDs. */
  static createSuccessResponse(params: {
    clickTransId: number | string;
    merchantTransId: string;
    merchantPrepareId?: number | string;
    merchantConfirmId?: number | string;
  }): ClickWebhookResponse {
    return buildSuccessResponse(params);
  }

  /** Builds an error response, using the standard message when no note is given. */
  static createErrorResponse(params: {
    clickTransId: number | string;
    merchantTransId: string;
    error: ClickErrorCode;
    errorNote?: string;
    merchantPrepareId?: number | string;
  }): ClickWebhookResponse {
    return buildErrorResponse(params);
  }

  /** Verifies a raw payload's MD5 signature using this handler's secret key. */
  verifySignature(payload: ClickWebhookPayload): boolean {
    return verifyClickSignature(payload, this.secretKey);
  }

  private mapCaughtError(
    err: unknown,
    clickTransId: number,
    merchantTransId: string,
  ): ClickWebhookResponse {
    if (err instanceof ClickError) {
      return ClickWebhookHandler.createErrorResponse({
        clickTransId,
        merchantTransId,
        error: err.code,
        errorNote: err.errorNote,
      });
    }
    return ClickWebhookHandler.createErrorResponse({
      clickTransId,
      merchantTransId,
      error: ClickErrorCode.ErrorUpdate,
      errorNote: "Internal error",
    });
  }

  /**
   * Parses, validates, and dispatches a Click webhook request, always returning a response.
   */
  async handleRequest(
    request: ClickWebhookPayload | Request | string,
  ): Promise<ClickWebhookResponse> {
    let payload: ClickWebhookPayload;
    try {
      payload = await parseClickWebhookPayload(request);
    } catch {
      return ClickWebhookHandler.createErrorResponse({
        clickTransId: 0,
        merchantTransId: "",
        error: ClickErrorCode.ErrorRequest,
        errorNote: "Invalid request payload",
      });
    }

    if (!hasRequiredWebhookFields(payload)) {
      const safeIds = extractSafeIds(payload);
      return ClickWebhookHandler.createErrorResponse({
        ...safeIds,
        error: ClickErrorCode.ErrorRequest,
        errorNote: "Missing required click parameters",
      });
    }

    const clickTransId = Number(payload.click_trans_id);
    const merchantTransId = payload.merchant_trans_id;
    const action = Number(payload.action);
    const amount = Number(payload.amount);
    const errorCode = Number(payload.error);
    const merchantPrepareId = isNonEmptyScalar(payload.merchant_prepare_id)
      ? String(payload.merchant_prepare_id)
      : undefined;
    const errorNote = typeof payload.error_note === "string" ? payload.error_note : undefined;

    if (String(payload.service_id) !== String(this.serviceId)) {
      return ClickWebhookHandler.createErrorResponse({
        clickTransId,
        merchantTransId,
        error: ClickErrorCode.SignCheckFailed,
        errorNote: "Service ID mismatch",
      });
    }

    if (!this.verifySignature(payload)) {
      return ClickWebhookHandler.createErrorResponse({
        clickTransId,
        merchantTransId,
        error: ClickErrorCode.SignCheckFailed,
        errorNote: "SIGN CHECK FAILED",
      });
    }

    if (errorCode < 0) {
      if (action === ClickAction.Complete && this.onCancel) {
        try {
          const cancelResult = await this.onCancel({
            clickTransId,
            serviceId: String(payload.service_id),
            merchantTransId,
            merchantPrepareId,
            amount,
            signTime: payload.sign_time,
            error: errorCode,
            errorNote,
            rawPayload: payload,
          });
          if (
            typeof cancelResult === "number" &&
            cancelResult !== ClickErrorCode.TransactionCanceled
          ) {
            return ClickWebhookHandler.createErrorResponse({
              clickTransId,
              merchantTransId,
              error: normalizeCallbackErrorCode(cancelResult),
            });
          }
        } catch (err: unknown) {
          return this.mapCaughtError(err, clickTransId, merchantTransId);
        }
      }
      return ClickWebhookHandler.createErrorResponse({
        clickTransId,
        merchantTransId,
        error: ClickErrorCode.TransactionCanceled,
        errorNote: errorNote ?? "Transaction cancelled",
      });
    }

    if (errorCode !== ClickErrorCode.Success) {
      return ClickWebhookHandler.createErrorResponse({
        clickTransId,
        merchantTransId,
        error: ClickErrorCode.ErrorRequest,
        errorNote: "Invalid click error status",
      });
    }

    try {
      if (action === ClickAction.Prepare) {
        if (!this.onPrepare) {
          return ClickWebhookHandler.createErrorResponse({
            clickTransId,
            merchantTransId,
            error: ClickErrorCode.ActionNotFound,
            errorNote: "Action not found",
          });
        }
        const result = await this.onPrepare({
          clickTransId,
          serviceId: String(payload.service_id),
          merchantTransId,
          amount,
          signTime: payload.sign_time,
          rawPayload: payload,
        });
        if (typeof result === "number") {
          return ClickWebhookHandler.createErrorResponse({
            clickTransId,
            merchantTransId,
            error: normalizeCallbackErrorCode(result),
          });
        }
        const prepObj = result as ClickPrepareResult | null | undefined;
        if (!isNonEmptyString(prepObj?.merchantPrepareId)) {
          return ClickWebhookHandler.createErrorResponse({
            clickTransId,
            merchantTransId,
            error: ClickErrorCode.ErrorUpdate,
          });
        }
        return ClickWebhookHandler.createSuccessResponse({
          clickTransId,
          merchantTransId,
          merchantPrepareId: prepObj.merchantPrepareId,
        });
      }

      if (action === ClickAction.Complete) {
        if (!this.onComplete) {
          return ClickWebhookHandler.createErrorResponse({
            clickTransId,
            merchantTransId,
            error: ClickErrorCode.ActionNotFound,
            errorNote: "Action not found",
          });
        }
        const result = await this.onComplete({
          clickTransId,
          serviceId: String(payload.service_id),
          merchantTransId,
          merchantPrepareId,
          amount,
          signTime: payload.sign_time,
          rawPayload: payload,
        });
        if (typeof result === "number") {
          return ClickWebhookHandler.createErrorResponse({
            clickTransId,
            merchantTransId,
            merchantPrepareId,
            error: normalizeCallbackErrorCode(result),
          });
        }
        const compObj = result as ClickCompleteResult | null | undefined;
        if (!isNonEmptyString(compObj?.merchantConfirmId)) {
          return ClickWebhookHandler.createErrorResponse({
            clickTransId,
            merchantTransId,
            merchantPrepareId,
            error: ClickErrorCode.ErrorUpdate,
          });
        }
        return ClickWebhookHandler.createSuccessResponse({
          clickTransId,
          merchantTransId,
          merchantPrepareId,
          merchantConfirmId: compObj.merchantConfirmId,
        });
      }

      return ClickWebhookHandler.createErrorResponse({
        clickTransId,
        merchantTransId,
        error: ClickErrorCode.ActionNotFound,
        errorNote: `Unknown action: ${action}`,
      });
    } catch (err: unknown) {
      return this.mapCaughtError(err, clickTransId, merchantTransId);
    }
  }
}
