/**
 * Options for constructing a {@link PayuzsHttpClient}.
 */
export interface HttpClientOptions {
  /** Base URL prepended to relative request paths. Trailing slashes are removed. */
  baseUrl?: string;
  /** Default request timeout in milliseconds. Defaults to `30000`. */
  timeoutMs?: number;
  /** Default headers sent with every request. */
  headers?: Record<string, string>;
}

/**
 * Per-request options for {@link PayuzsHttpClient.request}.
 */
export interface RequestOptions {
  /** HTTP method. Defaults to `"GET"`. */
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  /** Request headers, merged case-insensitively over the client defaults. */
  headers?: Record<string, string>;
  /** Request body. Strings, `FormData`, and `URLSearchParams` are sent as-is; other values are JSON-serialized. */
  body?: unknown;
  /** Request timeout in milliseconds. Defaults to the client timeout. */
  timeoutMs?: number;
}

/**
 * Common contract for a named payment gateway adapter.
 */
export interface BasePaymentGateway {
  /** Gateway name. */
  readonly name: string;
}

/**
 * Contract for an object that handles webhook requests.
 *
 * @typeParam TPayload - Accepted request payload type.
 * @typeParam TResponse - Response type returned to the gateway.
 */
export interface WebhookHandler<TPayload = unknown, TResponse = unknown> {
  /**
   * Processes an incoming webhook request.
   *
   * @param request - Parsed payload, a `Request` object, or a raw request string.
   * @returns The response to send back to the gateway.
   */
  handleRequest(request: TPayload | Request | string): Promise<TResponse>;
}
