import { NextResponse } from "next/server";
import { searchAll } from "@/lib/data";
import {
  ApiError,
  handleRouteError,
  requireApiUser,
} from "@/lib/http";
import { searchSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const parsed = searchSchema.safeParse({ q: url.searchParams.get("q") ?? "" });
    if (!parsed.success) {
      throw new ApiError(422, parsed.error.issues[0]?.message ?? "Некорректный запрос");
    }
    const results = searchAll(user.id, parsed.data.q);
    return NextResponse.json(results, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
