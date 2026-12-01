import { NextResponse } from "next/server";
import {
  createSession,
  deleteSessionsForUser,
  sessionCookie,
  updatePassword,
} from "@/lib/auth";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireApiUser,
  sessionMeta,
} from "@/lib/http";
import { logSecurityEvent } from "@/lib/security-log";
import { passwordChangeSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const input = await readValidated(request, passwordChangeSchema);
    const ok = updatePassword(user.id, input.currentPassword, input.newPassword);
    if (!ok) {
      throw new ApiError(400, "Текущий пароль указан неверно");
    }

    // Пароль изменён — завершаем все старые сессии и выдаём новую.
    deleteSessionsForUser(user.id);
    const session = createSession(user.id, sessionMeta(request));
    logSecurityEvent("password_changed", { userId: user.id, request });
    const response = NextResponse.json({ ok: true });
    response.cookies.set(sessionCookie(session.token, session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
