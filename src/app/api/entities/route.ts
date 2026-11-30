import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createEntity } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireWriter,
} from "@/lib/http";
import { entityCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const input = await readValidated(request, entityCreateSchema);
    const entity = createEntity(user.id, input.investigationId, input);
    if (!entity) throw new ApiError(404, "Исследование не найдено");
    revalidatePath(`/investigations/${input.investigationId}`);
    return NextResponse.json({ entity }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
