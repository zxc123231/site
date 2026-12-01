import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hashSessionToken, listSessions, SESSION_COOKIE } from "@/lib/auth";
import { handleRouteError, requireApiUser } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireApiUser();
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    const currentHash = token ? hashSessionToken(token) : null;
    const sessions = listSessions(user.id, currentHash);
    return NextResponse.json({ sessions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleRouteError(error);
  }
}
