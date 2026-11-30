import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireApiUser,
} from "@/lib/http";
import {
  getSubscriptionInfo,
  setSubscriptionCancellation,
} from "@/lib/subscription";
import { subscriptionActionSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const input = await readValidated(request, subscriptionActionSchema);

    if (!getSubscriptionInfo(user.id)) {
      throw new ApiError(404, "Подписка не найдена");
    }

    setSubscriptionCancellation(user.id, input.action === "cancel");
    revalidatePath("/billing");
    revalidatePath("/", "layout");

    return NextResponse.json({
      ok: true,
      subscription: getSubscriptionInfo(user.id),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
