import { NextRequest, NextResponse } from "next/server";
import { headers } from "../../rpc";
import { finishOperator } from "../operator-access";

export async function GET(req: NextRequest) {
  const response = await finishOperator(req);
  return (
    response ??
    NextResponse.json({ error: "unavailable" }, { status: 403, headers })
  );
}
