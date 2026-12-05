import { ClickClient, ClickErrorCode, ClickWebhookHandler } from "@payuzs/sdk";

export interface ClickRouteConfig {
  serviceId?: string;
  merchantId?: string;
  secretKey?: string;
}

export function createClickRouteHelpers(config?: ClickRouteConfig) {
  const serviceId = config?.serviceId ?? process.env.CLICK_SERVICE_ID ?? "12345";
  const merchantId = config?.merchantId ?? process.env.CLICK_MERCHANT_ID ?? "67890";
  const secretKey = config?.secretKey ?? process.env.CLICK_SECRET_KEY ?? "demo_secret";

  const clickClient = new ClickClient({ serviceId, merchantId, secretKey });
  const clickHandler = new ClickWebhookHandler({
    serviceId,
    merchantId,
    secretKey,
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

  return { clickClient, clickHandler };
}
