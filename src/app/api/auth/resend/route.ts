import { NextResponse } from "next/server";
import { findUserByEmail, issueVerificationCode } from "@/lib/auth";
import {
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  rateLimitError,
  readValidated,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";
import { devCodeIfMock, sendVerificationEmail } from "@/lib/verification";
import { z } from "zod";

export const runtime = "nodejs";

const resendSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const limit = checkRateLimit(`resend:${ip}`, 5, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, `Письмо уже отправлено. Подождите ${limit.retryAfterSeconds} с.`);
    }
    const input = await readValidated(request, resendSchema);
    const emailLimit = checkRateLimit(`resend:email:${input.email}`, 3, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      throw rateLimitError(emailLimit, `Письмо уже отправлено. Подождите ${emailLimit.retryAfterSeconds} с.`);
    }
    const user = findUserByEmail(input.email);
    // Не раскрываем, существует ли аккаунт.
    if (!user) return NextResponse.json({ ok: true });
    if (user.email_verified) {
      return NextResponse.json({ ok: true, alreadyVerified: true });
    }
    const { code } = issueVerificationCode(user.id);
    let mailFailed = false;
    try {
      await sendVerificationEmail(user.email, code);
    } catch (error) {
      console.error("[resend] send verification", error);
      mailFailed = true;
    }
    logSecurityEvent("verification_resent", { userId: user.id, request, meta: { mailFailed } });
    return NextResponse.json({ ok: true, devCode: devCodeIfMock(code), mailFailed });
  } catch (error) {
    return handleRouteError(error);
  }
}
