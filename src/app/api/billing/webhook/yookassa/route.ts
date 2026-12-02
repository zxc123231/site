import { NextResponse } from "next/server";
import {
  ApiError,
  getClientIp,
  handleRouteError,
  rateLimitError,
  readJson,
} from "@/lib/http";
import {
  findPaymentByProviderId,
  PaymentError,
  paymentsMode,
  syncYooKassaPayment,
} from "@/lib/payments";
import { checkRateLimit } from "@/lib/rate-limit";
import { z } from "zod";

export const runtime = "nodejs";

/**
 * Уведомления ЮKassa приходят без подписи и без Origin. Поэтому:
 * 1) не применяем CSRF-проверку same-origin;
 * 2) не доверяем телу запроса — по id находим свой платёж и перепроверяем
 *    статус, сумму и метаданные через API ЮKassa;
 * 3) повторная доставка идемпотентна: succeeded фиксируется один раз.
 */
const webhookSchema = z.object({
  type: z.literal("notification"),
  event: z.string().min(1).max(80),
  object: z.object({
    id: z.string().min(1).max(100),
  }),
});

export async function POST(request: Request) {
  try {
    const mode = paymentsMode();
    if (mode !== "yookassa") {
      // На стенде без ЮKassa уведомления не принимаем, но отвечаем 200,
      // чтобы провайдер не копил ошибки доставки.
      return NextResponse.json({ ok: true, ignored: true });
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(`webhook:yookassa:${ip}`, 600, 5 * 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, "Слишком много уведомлений.");
    }

    const raw = await readJson(request, 64 * 1024);
    const parsed = webhookSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError(400, "Некорректное уведомление", "WEBHOOK_INVALID");
    }

    const { event, object } = parsed.data;
    if (event !== "payment.succeeded" && event !== "payment.canceled") {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const payment = findPaymentByProviderId(object.id);
    if (!payment) {
      // Чужой или неизвестный платёж: не раскрываем, что он не найден.
      return NextResponse.json({ ok: true, ignored: true });
    }

    try {
      await syncYooKassaPayment(payment);
    } catch (error) {
      if (error instanceof PaymentError) {
        throw new ApiError(error.status, error.message, error.code);
      }
      throw error;
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
