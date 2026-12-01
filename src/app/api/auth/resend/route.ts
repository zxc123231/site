import { NextResponse } from "next/server";
import { findUserByEmail, issueVerificationCode } from "@/lib/auth";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  readValidated,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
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
      throw new ApiError(429, `Письмо уже отправлено. Подождите ${limit.retryAfterSeconds} с.`);
    }
    const input = await readValidated(request, resendSchema);
    const emailLimit = checkRateLimit(`resend:email:${input.email}`, 3, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      throw new ApiError(
        429,
        `Письмо уже отправлено. Подождите ${emailLimit.retryAfterSeconds} с.`,
      );
    }
    const user = findUserByEmail(input.email);
    if (!user) throw new ApiError(404, "Аккаунт не найден");
    if (user.email_verified) {
      return NextResponse.json({ ok: true, alreadyVerified: true });
    }
    const { code } = issueVerificationCode(user.id);
    await sendVerificationEmail(user.email, code);
    return NextResponse.json({ ok: true, devCode: devCodeIfMock(code) });
  } catch (error) {
    return handleRouteError(error);
  }
}
