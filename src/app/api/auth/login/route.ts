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
  readValidated,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const limit = checkRateLimit(`login:${ip}`, 12, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw new ApiError(
        429,
        `Слишком много попыток входа. Повторите через ${limit.retryAfterSeconds} с.`,
      );
    }

    const input = await readValidated(request, loginSchema);
    const emailLimit = checkRateLimit(`login:email:${input.email}`, 10, 10 * 60 * 1000);
    if (!emailLimit.allowed) {
      throw new ApiError(
        429,
        `Слишком много попыток входа. Повторите через ${emailLimit.retryAfterSeconds} с.`,
      );
    }

    const user = findUserByEmail(input.email);
    const passwordOk = verifyLoginPassword(user, input.password);

    if (!user || !passwordOk) {
      throw new ApiError(401, "Неверный email или пароль");
    }

    if (!user.email_verified) {
      throw new ApiError(
        403,
        "Почта не подтверждена. Введите код из письма.",
        "EMAIL_UNVERIFIED",
      );
    }

    const session = createSession(user.id);
    const response = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email },
    });
    response.cookies.set(sessionCookie(session.token, session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
