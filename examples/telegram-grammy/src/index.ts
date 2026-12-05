import { ClickClient, ClickErrorCode, ClickWebhookHandler } from "@payuzs/sdk";
import { Bot, InlineKeyboard } from "grammy";

export interface CreateTelegramClickOptions {
  botToken?: string;
  serviceId?: string;
  merchantId?: string;
  secretKey?: string;
}

export function createTelegramClickIntegration(options?: CreateTelegramClickOptions) {
  const serviceId = options?.serviceId ?? "12345";
  const merchantId = options?.merchantId ?? "67890";
  const secretKey = options?.secretKey ?? "demo_secret";

  const bot = new Bot(options?.botToken ?? "000000:demo_bot_token");
  const clickClient = new ClickClient({ serviceId, merchantId, secretKey });
  const orderChats = new Map<string, number>();

  bot.command("pay", async (ctx) => {
    const orderId = ctx.match.trim() || `tg_${ctx.from?.id ?? "guest"}_1`;
    if (ctx.chat !== undefined) {
      orderChats.set(orderId, ctx.chat.id);
    }

    const paymentUrl = clickClient.generatePaymentUrl({
      amount: 50000,
      transactionParam: orderId,
      returnUrl: "https://t.me/demo_payuzs_bot",
    });

    await ctx.reply(`Order ${orderId} — 50,000 UZS`, {
      reply_markup: new InlineKeyboard().url("Pay with Click", paymentUrl),
    });
  });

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
    onComplete: async (ctx) => {
      const chatId = orderChats.get(ctx.merchantTransId);
      if (chatId !== undefined) {
        await bot.api.sendMessage(
          chatId,
          `Payment confirmed for ${ctx.merchantTransId} (${ctx.amount} UZS).`,
        );
      }
      return { merchantConfirmId: `conf_${ctx.merchantTransId}` };
    },
  });

  return { bot, clickClient, clickHandler, orderChats };
}
