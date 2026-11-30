import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createInvestigation } from "@/lib/data";
import {
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireWriter,
} from "@/lib/http";
import { investigationCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireWriter();
    const input = await readValidated(request, investigationCreateSchema);
    const investigation = createInvestigation(
      user.id,
      input.name,
      input.description ?? "",
      input.color,
    );
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");
    return NextResponse.json({ investigation }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
