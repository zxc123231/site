import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hashSessionToken, revokeOtherSessions, SESSION_COOKIE } from "@/lib/auth";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  requireApiUser,
} from "@/lib/http";
import { logSecurityEvent } from "@/lib/security-log";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) throw new ApiError(401, "Требуется вход в аккаунт", "UNAUTHORIZED");
    const currentHash = hashSessionToken(token);
    const revoked = revokeOtherSessions(user.id, currentHash);
    logSecurityEvent("sessions_revoked", { userId: user.id, request, meta: { count: revoked } });
    return NextResponse.json({ ok: true, revoked });
  } catch (error) {
    return handleRouteError(error);
  }
}
