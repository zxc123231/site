import { NextResponse } from "next/server";
import {
  createSession,
  createUser,
  findUserByEmail,
  sessionCookie,
} from "@/lib/auth";
import { createStarterWorkspace } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  readValidated,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { createTrialSubscription } from "@/lib/subscription";
import { registerSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const limit = checkRateLimit(`register:${ip}`, 8, 15 * 60 * 1000);
    if (!limit.allowed) {
      throw new ApiError(
        429,
        `Слишком много попыток. Повторите через ${limit.retryAfterSeconds} с.`,
      );
    }

    const input = await readValidated(request, registerSchema);
    if (findUserByEmail(input.email)) {
      throw new ApiError(409, "Аккаунт с таким email уже существует", "EMAIL_TAKEN");
    }

    const user = createUser(input);
    createTrialSubscription(user.id);
    try {
      createStarterWorkspace(user.id);
    } catch (error) {
      console.error("[register] starter workspace", error);
    }

    const session = createSession(user.id);
    const response = NextResponse.json({ user });
    response.cookies.set(sessionCookie(session.token, session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
