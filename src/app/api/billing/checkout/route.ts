import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getPlan } from "@/lib/plans";
import {
  ApiError,
  assertSameOrigin,
  handleRouteError,
  readValidated,
  requireApiUser,
} from "@/lib/http";
import {
  activateMockSubscription,
  getSubscriptionInfo,
} from "@/lib/subscription";
import { checkoutSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const input = await readValidated(request, checkoutSchema);

    if (!getPlan(input.planId)) {
      throw new ApiError(422, "Неизвестный тариф");
    }

    const mode = process.env.PAYMENTS_MODE ?? "mock";
    if (mode !== "mock") {
      throw new ApiError(
        501,
        `Платёжный провайдер «${mode}» ещё не подключён. Используйте PAYMENTS_MODE=mock для демонстрации.`,
        "PAYMENT_PROVIDER_NOT_READY",
      );
    }

    activateMockSubscription(user.id, input.planId, input.interval);
    revalidatePath("/billing");
    revalidatePath("/", "layout");

    return NextResponse.json({
      ok: true,
      testMode: true,
      subscription: getSubscriptionInfo(user.id),
      message: "Демо-оплата выполнена. Реальные деньги не списывались.",
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
