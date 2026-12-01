import { NextResponse } from "next/server";
import { createSession, resetPasswordWithCode, sessionCookie } from "@/lib/auth";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  rateLimitError,
  readValidated,
  sessionMeta,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";
import { z } from "zod";

export const runtime = "nodejs";

const resetSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
  code: z.string().trim().regex(/^\d{6}$/, "Код состоит из 6 цифр"),
  password: z
    .string()
    .min(8, "Пароль должен содержать минимум 8 символов")
    .max(200)
    .regex(/[A-Za-zА-Яа-яЁё]/, "Добавьте в пароль хотя бы одну букву")
    .regex(/\d/, "Добавьте в пароль хотя бы одну цифру"),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const limit = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, `Слишком много попыток. Повторите через ${limit.retryAfterSeconds} с.`);
    }

    const input = await readValidated(request, resetSchema);
    const emailLimit = checkRateLimit(`reset:email:${input.email}`, 10, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      throw rateLimitError(emailLimit, `Слишком много попыток для этого адреса. Повторите через ${emailLimit.retryAfterSeconds} с.`);
    }
    const user = resetPasswordWithCode(input.email, input.code, input.password);
    if (!user) {
      throw new ApiError(
        400,
        "Неверный или просроченный код. Запросите новый.",
        "BAD_CODE",
      );
    }

    const session = createSession(user.id, sessionMeta(request));
    logSecurityEvent("password_reset", { userId: user.id, request });
    const response = NextResponse.json({ ok: true, user });
    response.cookies.set(sessionCookie(session.token, session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
