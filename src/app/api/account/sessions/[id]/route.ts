import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  deleteSessionByHash,
  hashSessionToken,
  SESSION_COOKIE,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  requireApiUser,
} from "@/lib/http";
import { logSecurityEvent } from "@/lib/security-log";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const { id } = await context.params;
    if (!/^[a-f0-9]{64}$/.test(id)) {
      throw new ApiError(422, "Некорректный идентификатор сессии");
    }

    const row = db
      .prepare("SELECT token_hash FROM sessions WHERE token_hash = ? AND user_id = ?")
      .get(id, user.id);
    if (!row) throw new ApiError(404, "Сессия не найдена");

    deleteSessionByHash(id);
    logSecurityEvent("session_revoked", { userId: user.id, request });

    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    const currentHash = token ? hashSessionToken(token) : null;
    const response = NextResponse.json({ ok: true, loggedOut: id === currentHash });
    if (id === currentHash) {
      response.cookies.set({
        name: SESSION_COOKIE,
        value: "",
        path: "/",
        maxAge: 0,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    }
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
