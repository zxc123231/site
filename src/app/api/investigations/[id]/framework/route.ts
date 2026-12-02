import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getFrameworkTree, saveFrameworkTree } from "@/lib/data";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireApiUser,
  requireWriter,
} from "@/lib/http";
import { frameworkSaveSchema } from "@/lib/validation";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: Context) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const tree = getFrameworkTree(user.id, id);
    return NextResponse.json({ tree }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const { id } = await context.params;
    const input = await readValidated(request, frameworkSaveSchema, 2 * 1024 * 1024);
    const ok = saveFrameworkTree(user.id, id, input.tree);
    if (!ok) throw new ApiError(404, "Исследование не найдено");
    revalidatePath(`/investigations/${id}`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
