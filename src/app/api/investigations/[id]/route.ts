import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { deleteInvestigation, updateInvestigation } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireWriter,
} from "@/lib/http";
import { investigationUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const { id } = await context.params;
    const input = await readValidated(request, investigationUpdateSchema);
    const investigation = updateInvestigation(user.id, id, input);
    if (!investigation) throw new ApiError(404, "Исследование не найдено");
    revalidatePath("/dashboard");
    revalidatePath(`/investigations/${id}`);
    return NextResponse.json({ investigation });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const { id } = await context.params;
    if (!deleteInvestigation(user.id, id)) {
      throw new ApiError(404, "Исследование не найдено");
    }
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
