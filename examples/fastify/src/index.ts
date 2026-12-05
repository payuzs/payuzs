import formbody from "@fastify/formbody";
import {
  ClickClient,
  ClickErrorCode,
  ClickWebhookHandler,
  type ClickWebhookPayload,
} from "@payuzs/sdk";
import Fastify, { type FastifyInstance } from "fastify";

export interface CreateFastifyAppOptions {
  serviceId?: string;
  merchantId?: string;
  secretKey?: string;
}

export function createFastifyApp(options?: CreateFastifyAppOptions): FastifyInstance {
  const serviceId = options?.serviceId ?? "12345";
  const merchantId = options?.merchantId ?? "67890";
  const secretKey = options?.secretKey ?? "demo_secret";

  const app = Fastify();
  void app.register(formbody);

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

  app.get<{ Querystring: { orderId?: string; amount?: string } }>(
    "/api/click/checkout",
    (request, reply) => {
      const orderId = request.query.orderId ?? "order_1001";
      const amount = Number(request.query.amount ?? 50000);
      const url = clickClient.generatePaymentUrl({
        amount,
        transactionParam: orderId,
        returnUrl: "https://example.com/payment/return",
      });
      return reply.send({ url });
    },
  );

  app.post("/api/click/webhook", async (request, reply) => {
    const result = await clickHandler.handleRequest(request.body as ClickWebhookPayload);
    return reply.send(result);
  });

  return app;
}
