import { PayuzsError } from "@payuzs/core";
import { ClickPassApi } from "./click-pass-api.js";
import type {
  ClickCheckTransactionParams,
  ClickCheckTransactionResponse,
  ClickPaymentUrlOptions,
  ClickRefundParams,
  ClickRefundResponse,
  ClickReturnParams,
} from "./types.js";

const CLICK_WEB_CHECKOUT_URL = "https://my.click.uz/services/pay";
const CLICK_APP_CHECKOUT_URL = "clickuz://services/pay";
const RESERVED_URL_KEYS = new Set([
  "service_id",
  "merchant_id",
  "merchant_user_id",
  "amount",
  "transaction_param",
  "return_url",
  "card_type",
  "communal_param",
]);

/**
 * Returns `true` when a Click Merchant API response reports success.
 *
 * @param response - Any Click response carrying an `error_code`.
 */
export function isClickSuccess(response: { error_code: number }): boolean {
  return response.error_code === 0;
}

/**
 * Formats a UZS amount the way Click checkout links expect it (`N.NN`).
 *
 * @param amount - Positive amount in UZS.
 * @throws {@link PayuzsError} When the amount is not a positive finite number.
 */
function formatCheckoutAmount(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new PayuzsError("amount must be a positive finite number");
  }
  const formatted = amount.toFixed(2);
  if (Number(formatted) <= 0) {
    throw new PayuzsError("amount must be a positive finite number");
  }
  return formatted;
}

/**
 * Client for the Click Merchant API, CLICK Pass, and Click checkout links.
 *
 * Checkout URLs are generated locally. Every other method signs a Merchant API
 * request and requires {@link ClickClientConfig.merchantUserId}.
 */
export class ClickClient extends ClickPassApi {
  /**
   * Builds a Click checkout URL.
   *
   * Uses the `clickuz://` app link when `appLink` is `true`, otherwise the
   * `https://my.click.uz` web checkout. `service_id`, `merchant_id`, `amount`, and
   * `transaction_param` are always included; `return_url` and `communal_param` are
   * included only when non-empty. Additional parameters whose keys are reserved or
   * already present are skipped.
   *
   * @param options - Payment amount (UZS), merchant transaction ID, and optional link settings.
   * @returns The complete checkout URL.
   */
  generatePaymentUrl(options: ClickPaymentUrlOptions): string {
    const base = options.appLink === true ? CLICK_APP_CHECKOUT_URL : CLICK_WEB_CHECKOUT_URL;
    const params = new URLSearchParams({
      service_id: this.serviceId,
      merchant_id: this.merchantId,
      amount: formatCheckoutAmount(options.amount),
      transaction_param: options.transactionParam,
    });

    if (options.merchantUserId !== undefined && options.merchantUserId !== "") {
      params.set("merchant_user_id", options.merchantUserId);
    }

    if (options.cardType !== undefined) {
      params.set("card_type", options.cardType);
    }

    if (options.returnUrl !== undefined && options.returnUrl !== "") {
      params.set("return_url", options.returnUrl);
    }

    if (options.communalParam !== undefined && options.communalParam !== "") {
      params.set("communal_param", options.communalParam);
    }

    if (options.additionalParams !== undefined) {
      for (const [key, value] of Object.entries(options.additionalParams)) {
        if (!RESERVED_URL_KEYS.has(key) && !params.has(key)) {
          params.set(key, String(value));
        }
      }
    }

    return `${base}?${params.toString()}`;
  }

  /**
   * Parses Click return parameters from a full URL, a query string, or
   * `URLSearchParams`.
   *
   * Fragments are ignored. `payment_id` is returned as a finite number, and
   * `merchant_trans_id` is returned when non-empty. Invalid or missing input
   * produces empty fields rather than throwing.
   *
   * @param input - URL, query string, or `URLSearchParams`.
   * @returns Parsed payment ID, merchant transaction ID, and all raw parameters.
   */
  parseReturnParams(input: string | URLSearchParams): ClickReturnParams {
    if (
      input === null ||
      input === undefined ||
      (typeof input !== "string" && !(input instanceof URLSearchParams))
    ) {
      return {
        paymentId: undefined,
        merchantTransId: undefined,
        rawParams: {},
      };
    }

    let searchParams: URLSearchParams;
    if (typeof input === "string") {
      try {
        const withoutFragment = input.split("#")[0] ?? "";
        if (withoutFragment.includes("?")) {
          searchParams = new URL(withoutFragment, "https://dummy.local").searchParams;
        } else if (withoutFragment.includes("=") || withoutFragment.includes("&")) {
          searchParams = new URLSearchParams(withoutFragment);
        } else {
          searchParams = new URLSearchParams();
        }
      } catch {
        const withoutFragment = input.split("#")[0] ?? "";
        const queryIndex = withoutFragment.indexOf("?");
        searchParams = new URLSearchParams(
          queryIndex === -1 ? "" : withoutFragment.slice(queryIndex + 1),
        );
      }
    } else {
      searchParams = input;
    }

    const rawParams: Record<string, string> = {};
    for (const [key, value] of searchParams.entries()) {
      rawParams[key] = value;
    }

    const paymentIdStr = rawParams.payment_id ?? rawParams.paymentId;
    const numPaymentId = Number(paymentIdStr);
    const paymentId =
      paymentIdStr !== undefined && paymentIdStr.trim() !== "" && Number.isFinite(numPaymentId)
        ? numPaymentId
        : undefined;

    const rawMerchantTransId =
      rawParams.merchant_trans_id ?? rawParams.merchantTransId ?? undefined;
    const merchantTransId =
      rawMerchantTransId !== undefined && rawMerchantTransId.trim() !== ""
        ? rawMerchantTransId
        : undefined;

    return {
      paymentId,
      merchantTransId,
      rawParams,
    };
  }

  /**
   * Looks up a transaction status through the Click Merchant API.
   *
   * When `paymentId` is set, calls the `status` endpoint. Otherwise calls
   * `status_by_mti` with `merchantTransId` and `paymentDate` (today's UTC date by
   * default).
   *
   * @param params - Payment ID, or merchant transaction ID plus optional payment date.
   * @returns Click status response.
   * @throws {@link PayuzsError} When neither `paymentId` nor `merchantTransId` is provided,
   *   or when `merchantUserId` is not configured.
   * @throws {@link PayuzsApiError} On network or HTTP failure.
   */
  async checkTransaction(
    params: ClickCheckTransactionParams,
  ): Promise<ClickCheckTransactionResponse> {
    if (
      params.paymentId === undefined &&
      (params.merchantTransId === undefined || params.merchantTransId === "")
    ) {
      throw new PayuzsError("Either paymentId or merchantTransId must be provided");
    }

    const headers = await this.getAuthHeaders();
    let path: string;
    if (params.paymentId === undefined) {
      const date = params.paymentDate ?? new Date().toISOString().slice(0, 10);
      path = `/payment/status_by_mti/${encodeURIComponent(this.serviceId)}/${encodeURIComponent(params.merchantTransId ?? "")}/${encodeURIComponent(date)}`;
    } else {
      path = `/payment/status/${encodeURIComponent(this.serviceId)}/${encodeURIComponent(params.paymentId)}`;
    }

    return this.http.request<ClickCheckTransactionResponse>(path, {
      method: "GET",
      headers,
    });
  }

  /**
   * Reverses a payment through the Click Merchant API.
   *
   * Sends a `DELETE` to the `payment/reversal` endpoint for the given payment ID.
   *
   * @param params - Payment ID to reverse.
   * @returns Click reversal response.
   * @throws {@link PayuzsError} When `merchantUserId` is not configured.
   * @throws {@link PayuzsApiError} On network or HTTP failure.
   */
  async refundTransaction(params: ClickRefundParams): Promise<ClickRefundResponse> {
    const headers = await this.getAuthHeaders();
    return this.http.request<ClickRefundResponse>(
      `/payment/reversal/${encodeURIComponent(this.serviceId)}/${encodeURIComponent(params.paymentId)}`,
      {
        method: "DELETE",
        headers,
      },
    );
  }
}
