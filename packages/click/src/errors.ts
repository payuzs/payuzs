import { PayuzsError } from "@payuzs/core";
import { ClickErrorCode } from "./types.js";

/**
 * Human-readable messages keyed by {@link ClickErrorCode}.
 */
export const CLICK_ERROR_MESSAGES: Record<ClickErrorCode, string> = {
  [ClickErrorCode.Success]: "Success",
  [ClickErrorCode.SignCheckFailed]: "SIGN CHECK FAILED",
  [ClickErrorCode.IncorrectAmount]: "Incorrect parameter amount",
  [ClickErrorCode.ActionNotFound]: "Action not found",
  [ClickErrorCode.AlreadyPaid]: "Already paid",
  [ClickErrorCode.UserNotFound]: "User does not exist",
  [ClickErrorCode.TransactionNotFound]: "Transaction does not exist",
  [ClickErrorCode.ErrorUpdate]: "Failed to update user",
  [ClickErrorCode.ErrorRequest]: "Error in request from click",
  [ClickErrorCode.TransactionCanceled]: "Transaction cancelled",
};

/**
 * Returns the standard message for a Click error code.
 *
 * @param code - Click error code.
 * @returns The mapped message, or `` `Click error code ${code}` `` for an unknown code.
 */
export function getClickErrorMessage(code: ClickErrorCode): string {
  return CLICK_ERROR_MESSAGES[code] ?? `Click error code ${code}`;
}

/**
 * Error carrying a Click error code and note.
 *
 * Webhook callbacks can throw this to return a specific error response to Click.
 */
export class ClickError extends PayuzsError {
  /** Click error code. */
  readonly code: ClickErrorCode;
  /** Human-readable error note returned in the webhook response. */
  readonly errorNote: string;

  /**
   * @param code - Click error code.
   * @param errorNote - Custom note. Defaults to the standard message for `code`.
   */
  constructor(code: ClickErrorCode, errorNote?: string) {
    const note = errorNote ?? CLICK_ERROR_MESSAGES[code] ?? `Click error code ${code}`;
    super(`Click error [${code}]: ${note}`);
    this.name = "ClickError";
    this.code = code;
    this.errorNote = note;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
