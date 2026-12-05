import { PayuzsError } from "./base.js";

/**
 * Error raised when an HTTP request fails.
 *
 * A `status` of `0` indicates a network or transport failure before any HTTP
 * response was received. For HTTP error responses, `status` is the response
 * status code and `body` holds the decoded response body when one was available.
 */
export class PayuzsApiError extends PayuzsError {
  /** HTTP status code, or `0` for a network/transport failure. */
  readonly status: number;
  /** Decoded error response body, when available. */
  readonly body?: unknown;

  /**
   * @param message - Human-readable error description.
   * @param status - HTTP status code, or `0` for a network/transport failure.
   * @param body - Decoded error response body, when available.
   */
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "PayuzsApiError";
    this.status = status;
    this.body = body;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
