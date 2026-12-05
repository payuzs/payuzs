/**
 * Commission receipt data required by the Uzbek fiscal module.
 *
 * Exactly one of `TIN` or `PINFL` must be set.
 */
export interface ClickFiscalCommissionInfo {
  /** Company tax identification number (9 digits). */
  TIN?: string;
  /** Personal identification number (14 digits). */
  PINFL?: string;
}

/**
 * One goods or services line in an OFD fiscal receipt.
 *
 * Field names are PascalCase because Click's fiscalization API is
 * case-sensitive.
 */
export interface ClickFiscalItem {
  /** Product or service name, including the unit of measurement. */
  Name: string;
  /** Barcode, when the product has one. */
  Barcode?: string;
  /** Marking codes, when the product is marked. */
  Labels?: string[];
  /** IKPU classification code (17 characters). */
  SPIC: string;
  /** Unit code. */
  Units?: number;
  /** Package code (up to 20 characters). */
  PackageCode: string;
  /** Price per unit in tiyin. */
  GoodPrice?: number;
  /** Total line amount in tiyin. */
  Price: number;
  /** Quantity. */
  Amount: number;
  /** VAT amount in tiyin. */
  VAT: number;
  /** VAT percentage. */
  VATPercent: number;
  /** Discount in tiyin. */
  Discount?: number;
  /** Other discounts in tiyin. */
  Other?: number;
  /** Commission receipt data (TIN or PINFL). */
  CommissionInfo: ClickFiscalCommissionInfo;
}

/**
 * Parameters for {@link ClickClient.submitFiscalItems}.
 */
export interface ClickFiscalSubmitItemsParams {
  /** Click payment ID the receipt belongs to. */
  paymentId: number;
  /** Goods and services. Must contain at least one item. */
  items: ClickFiscalItem[];
  /** Amount received as electronic cash, in tiyin. Defaults to `0`. */
  receivedEcash?: number;
  /** Amount received in cash, in tiyin. Defaults to `0`. */
  receivedCash?: number;
  /** Amount received by card, in tiyin. Defaults to `0`. */
  receivedCard?: number;
}

/**
 * Parameters for {@link ClickClient.submitFiscalQrCode}.
 */
export interface ClickFiscalSubmitQrCodeParams {
  /** Click payment ID the receipt belongs to. */
  paymentId: number;
  /** Fiscal receipt link issued by the OFD. */
  qrcode: string;
}

/**
 * Response from a fiscalization submission.
 */
export interface ClickFiscalSubmitResponse {
  /** Click status code. */
  error_code: number;
  /** Human-readable status description. */
  error_note: string;
}

/**
 * Response from the fiscal data lookup endpoint.
 *
 * This endpoint returns camelCase keys, unlike the rest of the Merchant API.
 */
export interface ClickFiscalDataResponse {
  /** Click payment ID. */
  paymentId?: number;
  /** Fiscal receipt link, when fiscalized. */
  qrCodeURL?: string;
}
