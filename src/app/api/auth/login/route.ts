import { NextResponse } from "next/server";
import {
  createSession,
  findUserByEmail,
  sessionCookie,
  verifyLoginPassword,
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
import { checkRateLimit } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const limit = checkRateLimit(`login:${ip}`, 12, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, `Слишком много попыток входа. Повторите через ${limit.retryAfterSeconds} с.`);
    }

    const input = await readValidated(request, loginSchema);
    const emailLimit = checkRateLimit(`login:email:${input.email}`, 10, 10 * 60 * 1000);
    if (!emailLimit.allowed) {
      throw rateLimitError(emailLimit, `Слишком много попыток входа. Повторите через ${emailLimit.retryAfterSeconds} с.`);
    }

    const user = findUserByEmail(input.email);
    const passwordOk = verifyLoginPassword(user, input.password);

    if (!user || !passwordOk) {
      logSecurityEvent("login_failed", { userId: user?.id ?? null, request });
      throw new ApiError(401, "Неверный email или пароль");
    }

    if (!user.email_verified) {
      logSecurityEvent("login_failed", { userId: user.id, request, meta: { reason: "unverified" } });
      throw new ApiError(
        403,
        "Почта не подтверждена. Введите код из письма.",
        "EMAIL_UNVERIFIED",
      );
    }

    const session = createSession(user.id, sessionMeta(request));
    logSecurityEvent("login_success", { userId: user.id, request });
    const response = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email },
    });
    response.cookies.set(sessionCookie(session.token, session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
