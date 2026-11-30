import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { updateProfile } from "@/lib/auth";
import {
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireApiUser,
} from "@/lib/http";
import { profileSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const input = await readValidated(request, profileSchema);
    const updated = updateProfile(user.id, input.name);
    revalidatePath("/", "layout");
    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}
