import { ClickMerchantApi } from "./merchant-api.js";
import type {
  ClickPassConfirmResponse,
  ClickPassConfirmationModeResponse,
  ClickPassPaymentParams,
  ClickPassPaymentResponse,
} from "./click-pass-types.js";

/**
 * CLICK Pass methods of {@link ClickClient}.
 */
export class ClickPassApi extends ClickMerchantApi {
  /**
   * Accepts a CLICK Pass payment from a scanned QR code.
   *
   * @param params - QR payload, amount, and optional cashbox and transaction IDs.
   * @returns Payment envelope; `payment_status` `2` means paid.
   */
  clickPassPayment(params: ClickPassPaymentParams): Promise<ClickPassPaymentResponse> {
    const body: Record<string, string | number> = {
      service_id: this.serviceIdValue,
      otp_data: params.otpData,
      amount: params.amount,
    };
    if (params.cashboxCode !== undefined && params.cashboxCode !== "") {
      body["cashbox_code"] = params.cashboxCode;
    }
    if (params.transactionId !== undefined && params.transactionId !== "") {
      body["transaction_id"] = params.transactionId;
    }
    return this.merchantRequest<ClickPassPaymentResponse>("/click_pass/payment", "POST", body);
  }

  /**
   * Confirms a CLICK Pass payment when confirmation mode is enabled for the service.
   *
   * Unconfirmed CLICK Pass payments are cancelled by Click after 30 seconds.
   *
   * @param paymentId - Click payment ID.
   * @returns Click's acknowledgement envelope.
   */
  confirmClickPassPayment(paymentId: number): Promise<ClickPassConfirmResponse> {
    return this.merchantRequest<ClickPassConfirmResponse>("/click_pass/confirm", "POST", {
      service_id: this.serviceIdValue,
      payment_id: paymentId,
    });
  }

  /**
   * Enables or disables CLICK Pass confirmation mode for the whole service.
   *
   * This is a service-wide setting, not a per-payment flag: every CLICK Pass payment
   * for the configured `serviceId` must then be confirmed manually.
   *
   * @param enabled - `true` to enable confirmation mode, `false` to disable it.
   * @returns Click's acknowledgement envelope.
   */
  setClickPassConfirmation(enabled: boolean): Promise<ClickPassConfirmationModeResponse> {
    return this.merchantRequest<ClickPassConfirmationModeResponse>(
      `/click_pass/confirmation/${encodeURIComponent(this.serviceId)}`,
      enabled ? "PUT" : "DELETE",
    );
  }
}
