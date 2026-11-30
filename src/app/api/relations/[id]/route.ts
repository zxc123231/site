import { NextResponse } from "next/server";
import { deleteRelation } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  requireWriter,
} from "@/lib/http";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const { id } = await context.params;
    if (!deleteRelation(user.id, id)) {
      throw new ApiError(404, "Связь не найдена");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
