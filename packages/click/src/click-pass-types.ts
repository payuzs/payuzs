/**
 * Parameters for {@link ClickClient.clickPassPayment}.
 */
export interface ClickPassPaymentParams {
  /** QR code content scanned from the customer's CLICK Pass. */
  otpData: string;
  /** Payment amount in Uzbek som (UZS). */
  amount: number;
  /** Cashbox identifier, when the merchant uses several. */
  cashboxCode?: string;
  /** Merchant transaction identifier. */
  transactionId?: string;
}

/**
 * Response from a CLICK Pass payment.
 *
 * `payment_status`: negative on error, `0` created, `1` processing, `2` paid.
 */
export interface ClickPassPaymentResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
  /** Click payment ID. */
  payment_id?: number;
  /** Payment status code. */
  payment_status?: number;
  /** Confirmation mode reported by Click. */
  confirm_mode?: number;
  /** Card type, e.g. `"private"` or `"corporate"`. */
  card_type?: string;
  /** Processing network, e.g. `"UZCARD"`, `"HUMO"` or `"WALLET"`. */
  processing_type?: string;
  /** Masked card number. */
  card_number?: string;
  /** Masked phone number. */
  phone_number?: string;
}

/**
 * Response from a CLICK Pass payment confirmation.
 */
export interface ClickPassConfirmResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
}

/**
 * Response from enabling or disabling CLICK Pass confirmation mode.
 */
export interface ClickPassConfirmationModeResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
}
