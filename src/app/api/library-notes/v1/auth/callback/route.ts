import { NextRequest, NextResponse } from "next/server";
import { headers } from "../../rpc";
import { finishOperator } from "../operator-access";
import { finishWeb } from "../web";

export async function GET(req: NextRequest) {
  const response = await finishOperator(req);
  return (
    response ??
    (await finishWeb(req)) ??
    NextResponse.json({ error: "unavailable" }, { status: 403, headers })
  );
}
