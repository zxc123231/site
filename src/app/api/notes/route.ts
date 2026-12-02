import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createNote } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireWriter,
} from "@/lib/http";
import { noteCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const input = await readValidated(request, noteCreateSchema, 2 * 1024 * 1024);
    const note = createNote(user.id, input.investigationId, {
      title: input.title,
      content: input.content,
      folder: input.folder,
    });
    if (!note) throw new ApiError(404, "Исследование не найдено");
    revalidatePath(`/investigations/${input.investigationId}`);
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
