import { PayuzsError } from "./base.js";

/**
 * Error raised when a payment gateway signature cannot be verified.
 */
export class PayuzsSignatureError extends PayuzsError {
  /**
   * @param message - Human-readable error description.
   *   Defaults to `"Invalid payment gateway signature"`.
   */
  constructor(message = "Invalid payment gateway signature") {
    super(message);
    this.name = "PayuzsSignatureError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
