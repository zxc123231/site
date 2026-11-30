import { NextResponse } from "next/server";
import { updatePassword } from "@/lib/auth";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireApiUser,
} from "@/lib/http";
import { passwordChangeSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const input = await readValidated(request, passwordChangeSchema);
    const ok = updatePassword(user.id, input.currentPassword, input.newPassword);
    if (!ok) {
      throw new ApiError(400, "Текущий пароль указан неверно");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
