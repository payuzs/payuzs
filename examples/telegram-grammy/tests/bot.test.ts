import { md5 } from "@payuzs/sdk";
import type { Update } from "grammy/types";
import { describe, expect, it } from "vite-plus/test";
import { createTelegramClickIntegration } from "../src/index.js";

function createMockResult(method: string, messageId: number) {
  if (method === "getMe") {
    return {
      ok: true,
      result: {
        id: 123456,
        is_bot: true,
        first_name: "DemoPayBot",
        username: "demo_payuzs_bot",
        can_join_groups: true,
        can_read_all_group_messages: false,
        supports_inline_queries: false,
        can_connect_to_business: false,
        has_main_web_app: false,
      },
    } as never;
  }

  return {
    ok: true,
    result: {
      message_id: messageId,
      date: 1700000000,
      chat: { id: 987654, type: "private", first_name: "Test" },
      text: "ok",
    },
  } as never;
}

describe("grammY Telegram Bot Click Integration", () => {
  const serviceId = "12345";
  const secretKey = "demo_secret";

  it("replies to /pay with a Click inline payment button and confirms on Complete", async () => {
    const sentCalls: Array<{ method: string; payload: Record<string, unknown> }> = [];
    const { bot, clickHandler } = createTelegramClickIntegration({
      serviceId,
      secretKey,
      botToken: "123456:demo_token",
    });

    bot.api.config.use((_prev, method, payload) => {
      sentCalls.push({ method, payload: payload as Record<string, unknown> });
      return Promise.resolve(createMockResult(method, sentCalls.length));
    });

    await bot.init();

    const update: Update = {
      update_id: 1,
      message: {
        message_id: 10,
        date: 1700000000,
        chat: { id: 987654, type: "private", first_name: "Test" },
        from: { id: 987654, is_bot: false, first_name: "Test" },
        text: "/pay order_tg_42",
        entities: [{ offset: 0, length: 4, type: "bot_command" }],
      },
    };

    await bot.handleUpdate(update);

    expect(sentCalls).toHaveLength(2);
    expect(sentCalls[0]?.method).toBe("getMe");
    expect(sentCalls[1]?.method).toBe("sendMessage");
    const replyMarkup = sentCalls[1]?.payload.reply_markup as {
      inline_keyboard: Array<Array<{ text: string; url: string }>>;
    };
    const payUrl = replyMarkup.inline_keyboard[0]?.[0]?.url;
    expect(payUrl).toContain("https://my.click.uz/services/pay");
    expect(payUrl).toContain("transaction_param=order_tg_42");

    const signTime = "2026-11-25 12:01:00";
    const signString = md5(
      `5001${serviceId}${secretKey}order_tg_42prep_order_tg_42500001${signTime}`,
    );
    const completeRes = await clickHandler.handleRequest({
      click_trans_id: 5001,
      service_id: serviceId,
      merchant_trans_id: "order_tg_42",
      merchant_prepare_id: "prep_order_tg_42",
      amount: "50000",
      action: 1,
      error: 0,
      sign_time: signTime,
      sign_string: signString,
    });

    expect(completeRes.error).toBe(0);
    expect(completeRes.merchant_confirm_id).toBe("conf_order_tg_42");
    expect(sentCalls).toHaveLength(3);
    expect(sentCalls[2]?.payload.text).toContain("order_tg_42");
  });
});
