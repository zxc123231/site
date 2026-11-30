import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createRelation } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireWriter,
} from "@/lib/http";
import { relationCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const input = await readValidated(request, relationCreateSchema);
    const relation = createRelation(user.id, input);
    if (!relation) {
      throw new ApiError(422, "Не удалось создать связь: проверьте сущности исследования");
    }
    revalidatePath(`/investigations/${input.investigationId}`);
    return NextResponse.json({ relation }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
