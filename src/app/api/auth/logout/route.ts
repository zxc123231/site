import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deleteSession, getCurrentUser, SESSION_COOKIE } from "@/lib/auth";
import { assertSameOrigin, handleRouteError } from "@/lib/http";
import { logSecurityEvent } from "@/lib/security-log";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await getCurrentUser();
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token) deleteSession(token);
    if (user) logSecurityEvent("logout", { userId: user.id, request });

    const response = NextResponse.json({ ok: true });
    response.cookies.set({
      name: SESSION_COOKIE,
      value: "",
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
