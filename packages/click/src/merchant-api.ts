import { PayuzsError } from "@payuzs/core";
import { ClickClientBase } from "./client-base.js";
import type {
  ClickCardTokenCreateParams,
  ClickCardTokenCreateResponse,
  ClickCardTokenDeleteResponse,
  ClickCardTokenPaymentParams,
  ClickCardTokenPaymentResponse,
  ClickCardTokenVerifyParams,
  ClickCardTokenVerifyResponse,
  ClickInvoiceCreateParams,
  ClickInvoiceCreateResponse,
  ClickInvoiceStatusResponse,
} from "./merchant-types.js";
import type {
  ClickFiscalDataResponse,
  ClickFiscalSubmitItemsParams,
  ClickFiscalSubmitQrCodeParams,
  ClickFiscalSubmitResponse,
} from "./fiscal-types.js";

/**
 * Invoice, card token, and fiscalization methods of {@link ClickClient}.
 */
export class ClickMerchantApi extends ClickClientBase {
  /**
   * Creates a Click invoice that can be sent to a customer's phone.
   *
   * @param params - Amount, recipient phone number, and merchant order ID.
   * @returns Click's invoice envelope, including `invoice_id` on success.
   * @throws {@link PayuzsError} When `merchantUserId` is not configured or the amount is invalid.
   * @throws {@link PayuzsApiError} On network or HTTP failure.
   */
  createInvoice(params: ClickInvoiceCreateParams): Promise<ClickInvoiceCreateResponse> {
    if (!Number.isFinite(params.amount) || params.amount <= 0) {
      return Promise.reject(new PayuzsError("amount must be a positive finite number"));
    }
    return this.merchantRequest<ClickInvoiceCreateResponse>("/invoice/create", "POST", {
      service_id: this.serviceIdValue,
      amount: params.amount,
      phone_number: params.phoneNumber,
      merchant_trans_id: params.merchantTransId,
    });
  }

  /**
   * Reads the status of a Click invoice.
   *
   * @param invoiceId - Invoice ID returned by {@link createInvoice}.
   * @returns Click's invoice status envelope with the raw status code.
   */
  getInvoiceStatus(invoiceId: number): Promise<ClickInvoiceStatusResponse> {
    return this.merchantRequest<ClickInvoiceStatusResponse>(
      `/invoice/status/${encodeURIComponent(this.serviceId)}/${encodeURIComponent(invoiceId)}`,
      "GET",
    );
  }

  /**
   * Creates a card token for card-on-file or recurring payments.
   *
   * The card number and expiry are sent to Click in the request body and are never
   * logged, returned, or stored by the SDK.
   *
   * @param params - Card number, `MMYY` expiry, and whether the token is single-use.
   * @returns Token data, including a masked phone number.
   */
  createCardToken(params: ClickCardTokenCreateParams): Promise<ClickCardTokenCreateResponse> {
    return this.merchantRequest<ClickCardTokenCreateResponse>("/card_token/request", "POST", {
      service_id: this.serviceIdValue,
      card_number: params.cardNumber,
      expire_date: params.expireDate,
      temporary: params.temporary === true ? 1 : 0,
    });
  }

  /**
   * Verifies a card token with the SMS code Click sent to the cardholder.
   *
   * @param params - Card token and SMS code.
   * @returns Verification result with a masked card number.
   */
  verifyCardToken(params: ClickCardTokenVerifyParams): Promise<ClickCardTokenVerifyResponse> {
    const numericCode = Number(params.smsCode);
    return this.merchantRequest<ClickCardTokenVerifyResponse>("/card_token/verify", "POST", {
      service_id: this.serviceIdValue,
      card_token: params.cardToken,
      sms_code: Number.isSafeInteger(numericCode) ? numericCode : params.smsCode,
    });
  }

  /**
   * Charges a verified card token.
   *
   * @param params - Token, amount in UZS, and merchant transaction ID.
   * @returns Click payment envelope with `payment_id` and `payment_status`.
   */
  payWithCardToken(params: ClickCardTokenPaymentParams): Promise<ClickCardTokenPaymentResponse> {
    return this.merchantRequest<ClickCardTokenPaymentResponse>("/card_token/payment", "POST", {
      service_id: this.serviceIdValue,
      card_token: params.cardToken,
      amount: params.amount,
      transaction_parameter: params.transactionParameter,
    });
  }

  /**
   * Deletes a stored card token.
   *
   * @param cardToken - Token to delete.
   * @returns Click's acknowledgement envelope.
   */
  deleteCardToken(cardToken: string): Promise<ClickCardTokenDeleteResponse> {
    return this.merchantRequest<ClickCardTokenDeleteResponse>(
      `/card_token/${encodeURIComponent(this.serviceId)}/${encodeURIComponent(cardToken)}`,
      "DELETE",
    );
  }

  /**
   * Submits goods and services data for an OFD fiscal receipt.
   *
   * @param params - Payment ID, at least one item, and received amounts in tiyin.
   * @returns Click's acknowledgement envelope.
   * @throws {@link PayuzsError} When `items` is empty.
   */
  submitFiscalItems(params: ClickFiscalSubmitItemsParams): Promise<ClickFiscalSubmitResponse> {
    if (params.items.length === 0) {
      return Promise.reject(new PayuzsError("items must contain at least one fiscal item"));
    }
    const items = params.items.map((item) => ({ ...item }));
    return this.merchantRequest<ClickFiscalSubmitResponse>(
      "/payment/ofd_data/submit_items",
      "POST",
      {
        service_id: this.serviceIdValue,
        payment_id: params.paymentId,
        items,
        received_ecash: params.receivedEcash ?? 0,
        received_cash: params.receivedCash ?? 0,
        received_card: params.receivedCard ?? 0,
      },
    );
  }

  /**
   * Submits a fiscal receipt QR link for a payment.
   *
   * @param params - Payment ID and the OFD receipt link.
   * @returns Click's acknowledgement envelope.
   */
  submitFiscalQrCode(params: ClickFiscalSubmitQrCodeParams): Promise<ClickFiscalSubmitResponse> {
    return this.merchantRequest<ClickFiscalSubmitResponse>(
      "/payment/ofd_data/submit_qrcode",
      "POST",
      {
        service_id: this.serviceIdValue,
        payment_id: params.paymentId,
        qrcode: params.qrcode,
      },
    );
  }

  /**
   * Reads the fiscal receipt link for a payment.
   *
   * @param paymentId - Click payment ID.
   * @returns `paymentId` and `qrCodeURL` in camelCase, as Click returns them.
   */
  getFiscalData(paymentId: number): Promise<ClickFiscalDataResponse> {
    return this.merchantRequest<ClickFiscalDataResponse>(
      `/payment/ofd_data/${encodeURIComponent(this.serviceId)}/${encodeURIComponent(paymentId)}`,
      "GET",
    );
  }
}
