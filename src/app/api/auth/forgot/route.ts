import { NextResponse } from "next/server";
import { findUserByEmail, issuePasswordResetCode } from "@/lib/auth";
import {
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  rateLimitError,
  readValidated,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";
import { devCodeIfMock, sendPasswordResetEmail } from "@/lib/verification";
import { z } from "zod";

export const runtime = "nodejs";

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const limit = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, `Слишком много попыток. Повторите через ${limit.retryAfterSeconds} с.`);
    }

    const input = await readValidated(request, forgotSchema);
    const emailLimit = checkRateLimit(`forgot:email:${input.email}`, 5, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      throw rateLimitError(emailLimit, `Слишком много писем на этот адрес. Повторите через ${emailLimit.retryAfterSeconds} с.`);
    }
    const user = findUserByEmail(input.email);

    // Не раскрываем, существует ли аккаунт: ответ одинаковый в любом случае.
    if (!user) {
      return NextResponse.json({ ok: true });
    }

    const { code } = issuePasswordResetCode(user.id);
    logSecurityEvent("password_reset_requested", { userId: user.id, request });
    let mailFailed = false;
    try {
      await sendPasswordResetEmail(user.email, code);
    } catch (error) {
      console.error("[forgot] send reset email", error);
      mailFailed = true;
    }

    return NextResponse.json({
      ok: true,
      mailFailed,
      devCode: devCodeIfMock(code),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
