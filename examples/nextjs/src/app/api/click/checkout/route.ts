import { NextResponse, type NextRequest } from "next/server.js";
import { createClickRouteHelpers } from "../../../../lib/click.js";

export function GET(request: NextRequest): NextResponse {
  const { clickClient } = createClickRouteHelpers();
  const orderId = request.nextUrl.searchParams.get("orderId") ?? "order_1001";
  const amount = Number(request.nextUrl.searchParams.get("amount") ?? 50000);

  const url = clickClient.generatePaymentUrl({
    amount,
    transactionParam: orderId,
    returnUrl: "https://example.com/payment/return",
  });

  return NextResponse.json({ url });
}
