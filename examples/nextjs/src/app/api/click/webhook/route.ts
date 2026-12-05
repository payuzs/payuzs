import { NextResponse, type NextRequest } from "next/server.js";
import { createClickRouteHelpers } from "../../../../lib/click.js";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const { clickHandler } = createClickRouteHelpers();
  const result = await clickHandler.handleRequest(request);
  return NextResponse.json(result);
}
