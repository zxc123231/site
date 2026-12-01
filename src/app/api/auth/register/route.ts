import { NextResponse } from "next/server";
import {
  createUser,
  findUserByEmail,
  issueVerificationCode,
  updateUnverifiedUser,
} from "@/lib/auth";
import { createStarterWorkspace } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  rateLimitError,
  readValidated,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";
import { createTrialSubscription } from "@/lib/subscription";
import { registerSchema } from "@/lib/validation";
import { devCodeIfMock, sendVerificationEmail } from "@/lib/verification";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const limit = checkRateLimit(`register:${ip}`, 8, 15 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, `Слишком много попыток. Повторите через ${limit.retryAfterSeconds} с.`);
    }

    const input = await readValidated(request, registerSchema);
    const emailLimit = checkRateLimit(`register:email:${input.email}`, 5, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      throw rateLimitError(emailLimit, `Слишком много попыток для этого адреса. Повторите через ${emailLimit.retryAfterSeconds} с.`);
    }
    const existing = findUserByEmail(input.email);
    if (existing?.email_verified) {
      throw new ApiError(409, "Аккаунт с таким email уже существует", "EMAIL_TAKEN");
    }

    let user: { id: string; email: string };
    if (existing) {
      // Повторная регистрация неподтверждённого аккаунта: обновляем данные
      // и отправляем новый код. Пароль меняется только до подтверждения почты.
      updateUnverifiedUser(existing.id, input.name, input.password);
      user = { id: existing.id, email: existing.email };
    } else {
      const created = createUser(input);
      createTrialSubscription(created.id);
      try {
        createStarterWorkspace(created.id);
      } catch (error) {
        console.error("[register] starter workspace", error);
      }
      user = { id: created.id, email: created.email };
    }

    const { code } = issueVerificationCode(user.id);
    logSecurityEvent("register", { userId: user.id, request, meta: { retry: Boolean(existing) } });
    let mailFailed = false;
    try {
      await sendVerificationEmail(user.email, code);
    } catch (error) {
      console.error("[register] send verification", error);
      mailFailed = true;
    }

    return NextResponse.json({
      requiresVerification: true,
      email: user.email,
      devCode: devCodeIfMock(code),
      mailFailed,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
