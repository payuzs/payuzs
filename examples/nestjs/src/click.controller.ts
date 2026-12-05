import { Body, Controller, Get, HttpCode, Inject, Post, Query } from "@nestjs/common";
import type { ClickWebhookPayload, ClickWebhookResponse } from "@payuzs/sdk";
import { ClickService } from "./click.service.js";

@Controller("api/click")
export class ClickController {
  constructor(@Inject(ClickService) private readonly clickService: ClickService) {}

  @Get("checkout")
  getCheckoutUrl(
    @Query("orderId") orderId = "order_1001",
    @Query("amount") amount = "50000",
  ): { url: string } {
    return { url: this.clickService.createPaymentUrl(orderId, Number(amount)) };
  }

  @Post("webhook")
  @HttpCode(200)
  handleWebhook(@Body() body: ClickWebhookPayload): Promise<ClickWebhookResponse> {
    return this.clickService.handleWebhook(body);
  }
}
