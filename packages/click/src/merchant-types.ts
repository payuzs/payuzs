/**
 * Parameters for {@link ClickClient.createInvoice}.
 */
export interface ClickInvoiceCreateParams {
  /** Invoice amount in Uzbek som (UZS). */
  amount: number;
  /** Recipient phone number, e.g. `"998901234567"`. */
  phoneNumber: string;
  /** Merchant order or account identifier. */
  merchantTransId: string;
}

/**
 * Response from the Click invoice creation endpoint.
 */
export interface ClickInvoiceCreateResponse {
  /** Click status code; `0` means the invoice was created. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
  /** Created invoice ID, when successful. */
  invoice_id?: number;
}

/**
 * Response from the Click invoice status endpoint.
 *
 * Click does not publish the full `invoice_status` code table; `-99` means the
 * invoice was deleted. Read `invoice_status_note` for the description.
 */
export interface ClickInvoiceStatusResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
  /** Raw invoice status code, when available. */
  invoice_status?: number;
  /** Human-readable invoice status, when available. */
  invoice_status_note?: string;
}

/**
 * Parameters for {@link ClickClient.createCardToken}.
 */
export interface ClickCardTokenCreateParams {
  /** Full card number. Sent to Click only; never stored or logged by the SDK. */
  cardNumber: string;
  /** Card expiry in `MMYY` format, e.g. `"0526"`. */
  expireDate: string;
  /** When `true`, requests a single-use token that Click deletes after payment. */
  temporary?: boolean;
}

/**
 * Response from the Click card token creation endpoint.
 */
export interface ClickCardTokenCreateResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
  /** Token representing the card. */
  card_token?: string;
  /** Masked phone number associated with the card. */
  phone_number?: string;
  /** Whether the token is single-use. */
  temporary?: boolean;
}

/**
 * Parameters for {@link ClickClient.verifyCardToken}.
 */
export interface ClickCardTokenVerifyParams {
  /** Card token returned by {@link ClickClient.createCardToken}. */
  cardToken: string;
  /** SMS code sent by Click. */
  smsCode: string;
}

/**
 * Response from the Click card token verification endpoint.
 */
export interface ClickCardTokenVerifyResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
  /** Masked card number, when verified. */
  card_number?: string;
}

/**
 * Parameters for {@link ClickClient.payWithCardToken}.
 */
export interface ClickCardTokenPaymentParams {
  /** Verified card token. */
  cardToken: string;
  /** Charge amount in Uzbek som (UZS). */
  amount: number;
  /** Merchant order or account identifier. */
  transactionParameter: string;
}

/**
 * Response from a card token charge.
 */
export interface ClickCardTokenPaymentResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
  /** Click payment ID, when created. */
  payment_id?: number;
  /** Click payment status code. */
  payment_status?: number;
}

/**
 * Response from the card token deletion endpoint.
 */
export interface ClickCardTokenDeleteResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
}
