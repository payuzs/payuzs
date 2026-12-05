import "reflect-metadata";
import { Module, type INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ClickController } from "./click.controller.js";
import { CLICK_CONFIG, ClickService, type ClickModuleConfig } from "./click.service.js";

export type CreateNestAppOptions = Partial<ClickModuleConfig>;

export function createNestApp(options?: CreateNestAppOptions): Promise<INestApplication> {
  const resolved: ClickModuleConfig = {
    serviceId: options?.serviceId ?? "12345",
    merchantId: options?.merchantId ?? "67890",
    secretKey: options?.secretKey ?? "demo_secret",
  };

  @Module({
    controllers: [ClickController],
    providers: [{ provide: CLICK_CONFIG, useValue: resolved }, ClickService],
  })
  class ClickExampleModule {}

  return NestFactory.create(ClickExampleModule, { logger: false });
}
