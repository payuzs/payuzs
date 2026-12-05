import { ClickClient, ClickErrorCode, ClickWebhookHandler } from "@payuzs/sdk";

export interface WorkerEnv {
  CLICK_SERVICE_ID?: string;
  CLICK_MERCHANT_ID?: string;
  CLICK_SECRET_KEY?: string;
}

export function createWorker(defaults?: WorkerEnv) {
  return {
    async fetch(request: Request, env?: WorkerEnv): Promise<Response> {
      const serviceId = env?.CLICK_SERVICE_ID ?? defaults?.CLICK_SERVICE_ID ?? "12345";
      const merchantId = env?.CLICK_MERCHANT_ID ?? defaults?.CLICK_MERCHANT_ID ?? "67890";
      const secretKey = env?.CLICK_SECRET_KEY ?? defaults?.CLICK_SECRET_KEY ?? "demo_secret";

      const url = new URL(request.url);

      if (request.method === "GET" && url.pathname === "/api/click/checkout") {
        const orderId = url.searchParams.get("orderId") ?? "order_1001";
        const amount = Number(url.searchParams.get("amount") ?? 50000);
        const click = new ClickClient({ serviceId, merchantId, secretKey });
        const paymentUrl = click.generatePaymentUrl({
          amount,
          transactionParam: orderId,
          returnUrl: "https://example.com/payment/return",
        });
        return Response.json({ url: paymentUrl });
      }

      if (request.method === "POST" && url.pathname === "/api/click/webhook") {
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

        const result = await clickHandler.handleRequest(request);
        return Response.json(result);
      }

      return Response.json({ error: "Not found" }, { status: 404 });
    },
  };
}

export default createWorker();
