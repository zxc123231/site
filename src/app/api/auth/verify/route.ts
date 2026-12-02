import { NextResponse } from "next/server";
import {
  confirmEmailCode,
  createSession,
  findUserByEmail,
  sessionCookie,
} from "@/lib/auth";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  rateLimitError,
  readValidated,
  sessionMeta,
} from "@/lib/http";
import { getOutboxFor, mailMode } from "@/lib/mailer";
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";
import { z } from "zod";

export const runtime = "nodejs";

const verifySchema = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
  code: z.string().trim().regex(/^\d{6}$/, "Код состоит из 6 цифр"),
});

/** Статус подтверждения + dev-код в mock-режиме. */
export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`verify-status:${ip}`, 60, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, "Слишком много запросов. Подождите немного.");
    }

    const url = new URL(request.url);
    const email = (url.searchParams.get("email") ?? "").trim().toLowerCase();
    if (!email) throw new ApiError(422, "Укажите email");

    // В production не раскрываем, зарегистрирован ли адрес и подтверждён ли он.
    // Статус нужен только для удобной отладки в mock-режиме.
    if (mailMode() !== "mock") {
      return NextResponse.json(
        { ok: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const user = findUserByEmail(email);
    if (!user) {
      return NextResponse.json(
        { verified: false },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const latest = getOutboxFor(email)[0];
    const match = latest?.text.match(/код подтверждения\D*(\d{6})/i);
    const devCode = match?.[1];

    return NextResponse.json(
      { verified: Boolean(user.email_verified), devCode },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const limit = checkRateLimit(`verify:${ip}`, 20, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, `Слишком много попыток. Подождите ${limit.retryAfterSeconds} с.`);
    }
    const input = await readValidated(request, verifySchema);
    const emailLimit = checkRateLimit(`verify:email:${input.email}`, 10, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      throw rateLimitError(emailLimit, `Слишком много попыток для этого адреса. Подождите ${emailLimit.retryAfterSeconds} с.`);
    }
    const existing = findUserByEmail(input.email);
    if (existing?.email_verified) {
      throw new ApiError(
        409,
        "Почта уже подтверждена. Войдите в аккаунт.",
        "ALREADY_VERIFIED",
      );
    }
    const user = confirmEmailCode(input.email, input.code);
    if (!user) {
      throw new ApiError(400, "Неверный или просроченный код. Запросите новый.", "BAD_CODE");
    }
    const session = createSession(user.id, sessionMeta(request));
    logSecurityEvent("email_verified", { userId: user.id, request });
    const response = NextResponse.json({ ok: true, user });
    response.cookies.set(sessionCookie(session.token, session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
