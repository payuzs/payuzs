import { PayuzsApiError } from "../errors/api.js";
import type { HttpClientOptions, RequestOptions } from "../types/index.js";

function mergeHeadersCaseInsensitive(
  ...sources: Array<Record<string, string> | undefined>
): Record<string, string> {
  const result: Record<string, string> = {};
  const lowerToKey = new Map<string, string>();
  for (const source of sources) {
    if (!source) continue;
    for (const [key, value] of Object.entries(source)) {
      const lower = key.toLowerCase();
      const existingKey = lowerToKey.get(lower);
      if (existingKey !== undefined && existingKey !== key) {
        delete result[existingKey];
      }
      lowerToKey.set(lower, key);
      result[key] = value;
    }
  }
  return result;
}

/**
 * Small `fetch`-based HTTP client used by Payuzs gateway adapters.
 *
 * Requests time out with `AbortSignal.timeout` (30 seconds by default), JSON request
 * bodies are serialized automatically, and JSON responses are parsed when the
 * `content-type` header contains `application/json`. Non-2xx responses and network
 * failures are surfaced as {@link PayuzsApiError}.
 */
export class PayuzsHttpClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly defaultHeaders: Record<string, string>;

  /**
   * @param options - Optional base URL, default timeout, and default headers.
   *   A configured `baseUrl` has trailing slashes removed.
   */
  constructor(options?: HttpClientOptions) {
    this.baseUrl = options?.baseUrl?.replace(/\/+$/u, "") ?? "";
    this.timeoutMs = options?.timeoutMs ?? 30000;
    this.defaultHeaders = mergeHeadersCaseInsensitive(
      { Accept: "application/json" },
      options?.headers,
    );
  }

  /**
   * Performs an HTTP request and returns the parsed response body.
   *
   * `pathOrUrl` may be absolute (`http://` or `https://`) or relative to the
   * configured base URL. Header names are merged case-insensitively, with request
   * headers overriding client defaults. A `string`, `FormData`, or
   * `URLSearchParams` body is sent as-is; any other body is JSON-serialized unless a
   * `Content-Type` header is already set.
   *
   * @typeParam T - Expected response body type.
   * @param pathOrUrl - Absolute URL or path to request.
   * @param options - Request method, headers, body, and per-request timeout.
   * @returns The parsed response body, or the raw text when it is not JSON.
   * @throws {@link PayuzsApiError} On network failure (status `0`) or a non-2xx response.
   */
  async request<T>(pathOrUrl: string, options?: RequestOptions): Promise<T> {
    const isAbsolute = /^https?:\/\//iu.test(pathOrUrl);
    const url = isAbsolute
      ? pathOrUrl
      : `${this.baseUrl}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;

    const headers = mergeHeadersCaseInsensitive(this.defaultHeaders, options?.headers);

    let body: BodyInit | undefined;
    if (options?.body !== undefined) {
      if (
        typeof options.body === "string" ||
        options.body instanceof FormData ||
        options.body instanceof URLSearchParams
      ) {
        body = options.body;
      } else {
        const hasContentType = Object.keys(headers).some(
          (key) => key.toLowerCase() === "content-type",
        );
        if (!hasContentType) {
          headers["Content-Type"] = "application/json";
        }
        body = JSON.stringify(options.body);
      }
    }

    const timeout = options?.timeoutMs ?? this.timeoutMs;
    const signal = AbortSignal.timeout(timeout);

    let response: Response;
    let rawText: string;
    try {
      response = await globalThis.fetch(url, {
        method: options?.method ?? "GET",
        headers,
        body,
        signal,
      });
      rawText = await response.text();
    } catch (err: unknown) {
      if (err instanceof PayuzsApiError) {
        throw err;
      }
      const message = err instanceof Error ? err.message : String(err);
      throw new PayuzsApiError(`Network request failed: ${message}`, 0, err);
    }
    let responseData: unknown = rawText;
    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    if (contentType.includes("application/json")) {
      try {
        responseData = JSON.parse(rawText);
      } catch {
        responseData = rawText;
      }
    }

    if (!response.ok) {
      throw new PayuzsApiError(
        `HTTP request to ${url} failed with status ${response.status}`,
        response.status,
        responseData,
      );
    }

    return responseData as T;
  }

  /**
   * Sends a `GET` request. Equivalent to {@link request} with `method: "GET"`.
   *
   * @typeParam T - Expected response body type.
   */
  get<T>(url: string, options?: Omit<RequestOptions, "method">): Promise<T> {
    return this.request<T>(url, { ...options, method: "GET" });
  }

  /**
   * Sends a `POST` request. Equivalent to {@link request} with `method: "POST"`.
   *
   * @typeParam T - Expected response body type.
   * @param body - Request body; non-string values are JSON-serialized by {@link request}.
   */
  post<T>(
    url: string,
    body?: unknown,
    options?: Omit<RequestOptions, "method" | "body">,
  ): Promise<T> {
    return this.request<T>(url, { ...options, method: "POST", body });
  }
}
