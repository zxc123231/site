import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { deleteEntity, updateEntity } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireWriter,
} from "@/lib/http";
import { entityUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const { id } = await context.params;
    const input = await readValidated(request, entityUpdateSchema);
    const entity = updateEntity(user.id, id, input);
    if (!entity) throw new ApiError(404, "Сущность не найдена");
    revalidatePath(`/investigations/${entity.investigationId}`);
    return NextResponse.json({ entity });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const { id } = await context.params;
    if (!deleteEntity(user.id, id)) {
      throw new ApiError(404, "Сущность не найдена");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
