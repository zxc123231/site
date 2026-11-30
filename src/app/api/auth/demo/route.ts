import { NextResponse } from "next/server";
import { createSession, getDemoUser, sessionCookie } from "@/lib/auth";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleRouteError,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";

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
      throw new ApiError(429, "Слишком много попыток. Попробуйте позже.");
    }

    const user = getDemoUser();
    if (!user) {
      throw new ApiError(404, "Демо-аккаунт не найден");
    }

    const session = createSession(user.id);
    const response = NextResponse.json({ user });
    response.cookies.set(sessionCookie(session.token, session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
