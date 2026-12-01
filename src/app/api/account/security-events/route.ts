import { NextResponse } from "next/server";
import { handleRouteError, requireApiUser } from "@/lib/http";
import { listSecurityEvents } from "@/lib/security-log";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireApiUser();
    const events = listSecurityEvents(user.id, 50);
    return NextResponse.json({ events }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleRouteError(error);
  }
}
