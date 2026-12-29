import type { NextRequest } from "next/server";
import { adminInput, adminResponse } from "@/lib/ai/admin";
import { fail, readWorkspaceRequest } from "@/lib/ai/request";
import { linkAccess } from "@/lib/analytics/link";

export async function POST(req: NextRequest) {
  const body = await readWorkspaceRequest(req);
  if (body instanceof Response) return body;
  // Only the dashboard exchanges the private link for a browser session.
  const access = await linkAccess(req);
  if (!access || access.issue) return fail(401, "전용 링크로 열어 주세요.");
  const parsed = adminInput.safeParse(body);
  if (!parsed.success) return fail(400, "입력 내용을 확인해 주세요.");
  try {
    const response = await adminResponse(parsed.data);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return fail(
      503,
      "저장소에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
  }
}
