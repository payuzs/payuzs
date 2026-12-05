/**
 * Base class for all errors thrown by the Payuzs SDK.
 *
 * Subclasses set a specific `name` and restore the prototype chain so that
 * `instanceof` checks keep working when the code is transpiled to older targets.
 */
export class PayuzsError extends Error {
  /**
   * @param message - Human-readable error description.
   */
  constructor(message: string) {
    super(message);
    this.name = "PayuzsError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
