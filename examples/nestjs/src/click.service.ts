import { Inject, Injectable } from "@nestjs/common";
import {
  ClickClient,
  ClickErrorCode,
  ClickWebhookHandler,
  type ClickWebhookPayload,
  type ClickWebhookResponse,
} from "@payuzs/sdk";

export interface ClickModuleConfig {
  serviceId: string;
  merchantId: string;
  secretKey: string;
}

export const CLICK_CONFIG = "CLICK_CONFIG";

@Injectable()
export class ClickService {
  private readonly client: ClickClient;
  private readonly webhook: ClickWebhookHandler;

  constructor(@Inject(CLICK_CONFIG) config: ClickModuleConfig) {
    this.client = new ClickClient({
      serviceId: config.serviceId,
      merchantId: config.merchantId,
      secretKey: config.secretKey,
    });
    this.webhook = new ClickWebhookHandler({
      serviceId: config.serviceId,
      merchantId: config.merchantId,
      secretKey: config.secretKey,
      onPrepare: (ctx) => {
        if (ctx.merchantTransId === "invalid_order") {
          return Promise.resolve(ClickErrorCode.UserNotFound);
        }
        return Promise.resolve({ merchantPrepareId: `prep_${ctx.merchantTransId}` });
      },
      onComplete: (ctx) => {
        return Promise.resolve({ merchantConfirmId: `conf_${ctx.merchantTransId}` });
      },
    });
  }

  createPaymentUrl(orderId: string, amount: number): string {
    return this.client.generatePaymentUrl({
      amount,
      transactionParam: orderId,
      returnUrl: "https://example.com/payment/return",
    });
  }

  handleWebhook(payload: ClickWebhookPayload): Promise<ClickWebhookResponse> {
    return this.webhook.handleRequest(payload);
  }
}
