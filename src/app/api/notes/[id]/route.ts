import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { deleteNote, updateNote } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireWriter,
} from "@/lib/http";
import { noteUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const { id } = await context.params;
    const input = await readValidated(request, noteUpdateSchema, 2 * 1024 * 1024);
    try {
      const note = updateNote(user.id, id, input);
      if (!note) throw new ApiError(404, "Заметка не найдена");
      revalidatePath(`/investigations/${note.investigationId}`);
      return NextResponse.json({ note });
    } catch (error) {
      if (error instanceof Error && error.message === "INVALID_ENTITY_LINK") {
        throw new ApiError(422, "Одна из сущностей не принадлежит исследованию");
      }
      throw error;
    }
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const { id } = await context.params;
    if (!deleteNote(user.id, id)) {
      throw new ApiError(404, "Заметка не найдена");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
