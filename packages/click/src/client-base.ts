import { PayuzsError, PayuzsHttpClient, sha1 } from "@payuzs/core";
import type { ClickClientConfig } from "./types.js";

const DEFAULT_CLICK_BASE_URL = "https://api.click.uz/v2/merchant";

/**
 * Shared configuration, HTTP transport, and Merchant API authentication for
 * {@link ClickClient} and its merchant API layers.
 */
export class ClickClientBase {
  /** Click service ID. */
  readonly serviceId: string;
  /** Click merchant ID. */
  readonly merchantId: string;
  /** Click merchant secret key. */
  readonly secretKey: string;
  /** Merchant user ID used to authenticate Merchant Shop API calls. */
  readonly merchantUserId?: string;
  protected readonly http: PayuzsHttpClient;

  /**
   * @param config - Click credentials and optional API URL/timeout overrides.
   */
  constructor(config: ClickClientConfig) {
    this.serviceId = config.serviceId;
    this.merchantId = config.merchantId;
    this.secretKey = config.secretKey;
    this.merchantUserId = config.merchantUserId;

    this.http = new PayuzsHttpClient({
      baseUrl: config.baseUrl ?? DEFAULT_CLICK_BASE_URL,
      timeoutMs: config.timeoutMs ?? 30000,
    });
  }

  protected async getAuthHeaders(): Promise<Record<string, string>> {
    if (this.merchantUserId === undefined || this.merchantUserId === "") {
      throw new PayuzsError(
        "merchantUserId is required in ClickClientConfig to call Click Merchant Shop API",
      );
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const digest = await sha1(`${timestamp}${this.secretKey}`);
    return {
      Auth: `${this.merchantUserId}:${digest}:${timestamp}`,
    };
  }

  protected get serviceIdValue(): number | string {
    const parsed = Number(this.serviceId);
    return Number.isSafeInteger(parsed) ? parsed : this.serviceId;
  }

  protected async merchantRequest<T>(
    path: string,
    method: "GET" | "POST" | "PUT" | "DELETE",
    body?: unknown,
  ): Promise<T> {
    const headers = await this.getAuthHeaders();
    return this.http.request<T>(path, { method, headers, body });
  }
}
