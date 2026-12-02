import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getPlan } from "@/lib/plans";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleRouteError,
  rateLimitError,
  readValidated,
  requireApiUser,
} from "@/lib/http";
import {
  mockPaymentsAllowed,
  PaymentError,
  paymentsMode,
  publicAppUrl,
  startYooKassaCheckout,
} from "@/lib/payments";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  activateMockSubscription,
  getSubscriptionInfo,
} from "@/lib/subscription";
import { checkoutSchema } from "@/lib/validation";

export const runtime = "nodejs";

function paymentRouteError(error: unknown) {
  if (error instanceof PaymentError) {
    return handleRouteError(new ApiError(error.status, error.message, error.code));
  }
  return handleRouteError(error);
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const input = await readValidated(request, checkoutSchema, 32 * 1024);

    const plan = getPlan(input.planId);
    if (!plan) throw new ApiError(422, "Неизвестный тариф");

    const mode = paymentsMode();
    if (mode === "unsupported") {
      throw new ApiError(
        503,
        "Платёжный провайдер не поддерживается. Проверьте настройки PAYMENTS_MODE.",
        "PAYMENT_PROVIDER_NOT_READY",
      );
    }

    const ip = getClientIp(request);
    const perUser = checkRateLimit(`checkout:user:${user.id}`, 10, 60 * 60 * 1000);
    if (!perUser.allowed) {
      throw rateLimitError(
        perUser,
        `Слишком много попыток оплаты. Повторите через ${perUser.retryAfterSeconds} с.`,
      );
    }
    const perIp = checkRateLimit(`checkout:ip:${ip}`, 30, 60 * 60 * 1000);
    if (!perIp.allowed) {
      throw rateLimitError(
        perIp,
        `Слишком много попыток оплаты. Повторите через ${perIp.retryAfterSeconds} с.`,
      );
    }

    if (mode === "mock") {
      if (!mockPaymentsAllowed()) {
        throw new ApiError(
          503,
          "Демо-оплата отключена на этом стенде. Подключите ЮKassa.",
          "PAYMENT_PROVIDER_NOT_READY",
        );
      }

      activateMockSubscription(user.id, plan.id, "month");
      revalidatePath("/billing");
      revalidatePath("/", "layout");

      return NextResponse.json({
        ok: true,
        mode: "mock",
        testMode: true,
        subscription: getSubscriptionInfo(user.id),
        message: "Демо-оплата выполнена. Реальные деньги не списывались.",
      });
    }

    const baseUrl = publicAppUrl();
    if (!baseUrl) {
      throw new ApiError(
        503,
        "Оплата временно недоступна: не настроен публичный адрес приложения (APP_URL).",
        "PAYMENT_NOT_CONFIGURED",
      );
    }

    try {
      const { payment } = await startYooKassaCheckout(user.id, baseUrl);
      return NextResponse.json({
        ok: true,
        mode: "yookassa",
        paymentId: payment.id,
        confirmationUrl: payment.confirmationUrl,
        amount: payment.amount,
        currency: payment.currency,
      });
    } catch (error) {
      return paymentRouteError(error);
    }
  } catch (error) {
    return handleRouteError(error);
  }
}
