import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  ApiError,
  handleRouteError,
  rateLimitError,
  requireApiUser,
} from "@/lib/http";
import {
  getPaymentForUser,
  PaymentError,
  syncYooKassaPayment,
  type PaymentRecord,
} from "@/lib/payments";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

interface Context {
  params: Promise<{ id: string }>;
}

const PAYMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function clientPayment(payment: PaymentRecord) {
  return {
    id: payment.id,
    planId: payment.planId,
    status: payment.status,
    amount: payment.amount,
    currency: payment.currency,
    createdAt: payment.createdAt,
    paidAt: payment.paidAt,
  };
}

export async function GET(_request: Request, context: Context) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    if (!PAYMENT_ID.test(id)) {
      throw new ApiError(422, "Некорректный идентификатор платежа");
    }

    const limit = checkRateLimit(`payment-status:${user.id}`, 60, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(
        limit,
        `Слишком много проверок. Повторите через ${limit.retryAfterSeconds} с.`,
      );
    }

    let payment = getPaymentForUser(id, user.id);
    if (!payment) throw new ApiError(404, "Платёж не найден");

    if (payment.provider === "yookassa" && payment.status === "pending") {
      try {
        payment = await syncYooKassaPayment(payment);
      } catch (error) {
        if (error instanceof PaymentError) {
          // Временная недоступность провайдера — не ошибка пользователя:
          // показываем, что платёж ещё обрабатывается.
          if (
            error.code === "PAYMENT_NETWORK" ||
            error.code === "PAYMENT_PROVIDER_RESPONSE"
          ) {
            return NextResponse.json(
              { payment: clientPayment(payment), pending: true },
              { headers: { "Cache-Control": "no-store" } },
            );
          }
          throw new ApiError(error.status, error.message, error.code);
        }
        throw error;
      }
    }

    if (payment.status === "succeeded") {
      revalidatePath("/billing");
      revalidatePath("/", "layout");
    }

    return NextResponse.json(
      { payment: clientPayment(payment), pending: payment.status === "pending" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
