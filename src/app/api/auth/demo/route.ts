import { NextResponse } from "next/server";
import { createSession, getDemoUser, sessionCookie } from "@/lib/auth";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  rateLimitError,
  sessionMeta,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    if (process.env.DEMO_MODE === "false") {
      throw new ApiError(404, "Демо-режим отключён");
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(`demo:${ip}`, 20, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, "Слишком много попыток. Попробуйте позже.");
    }

    const user = getDemoUser();
    if (!user) {
      throw new ApiError(404, "Демо-аккаунт не найден");
    }

    const session = createSession(user.id, sessionMeta(request));
    logSecurityEvent("login_success", { userId: user.id, request, meta: { demo: true } });
    const response = NextResponse.json({ user });
    response.cookies.set(sessionCookie(session.token, session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
