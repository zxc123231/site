"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock3,
  CreditCard,
  Landmark,
  Loader2,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { api, ApiClientError } from "@/lib/api-client";
import {
  formatRub,
  SINGLE_PLAN,
  type PlanId,
} from "@/lib/plans";
import type { PaymentsMode } from "@/lib/payments";
import type { AccessInfo } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

interface CheckoutResponse {
  ok: boolean;
  mode: "mock" | "yookassa";
  message?: string;
  paymentId?: string;
  confirmationUrl?: string | null;
}

interface PaymentStatusResponse {
  payment: {
    id: string;
    status: "pending" | "succeeded" | "canceled" | "failed";
    amount: number;
    currency: string;
    paidAt: string | null;
  };
  pending?: boolean;
}

export function BillingManager({
  access,
  mode,
  returnedPaymentId,
}: {
  access: AccessInfo;
  mode: PaymentsMode;
  returnedPaymentId?: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = useState<PlanId | "action" | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(Boolean(returnedPaymentId));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const subscription = access.subscription;
  const isActive = subscription?.status === "active";
  const planId: PlanId = SINGLE_PLAN.id;

  useEffect(() => {
    if (!returnedPaymentId) return;
    let active = true;
    setCheckingPayment(true);
    setError(null);

    (async () => {
      try {
        const data = await api<PaymentStatusResponse>(
          `/api/billing/payments/${encodeURIComponent(returnedPaymentId)}`,
        );
        if (!active) return;
        if (data.payment.status === "succeeded") {
          toast({
            title: "Оплата прошла",
            description: "Подписка активирована. Спасибо!",
          });
          router.replace("/billing");
          router.refresh();
        } else if (
          data.payment.status === "canceled" ||
          data.payment.status === "failed"
        ) {
          setError("Платёж не завершён. Деньги не списаны — можно попробовать снова.");
          router.replace("/billing");
        } else {
          setNotice(
            "Платёж ещё обрабатывается. Обычно это занимает несколько секунд — обновите страницу.",
          );
        }
      } catch (caught) {
        if (!active) return;
        setError(
          caught instanceof ApiClientError
            ? caught.message
            : "Не удалось проверить платёж. Обновите страницу или напишите в поддержку.",
        );
      } finally {
        if (active) setCheckingPayment(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [returnedPaymentId, router, toast]);

  async function checkout() {
    setError(null);
    setNotice(null);
    setPending(planId);
    try {
      const result = await api<CheckoutResponse>("/api/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ planId, interval: "month" }),
      });

      if (result.mode === "yookassa") {
        if (!result.confirmationUrl) {
          throw new ApiClientError("Платёжный сервис не выдал ссылку на оплату.", 502);
        }
        window.location.assign(result.confirmationUrl);
        return;
      }

      toast({
        title: "Подписка активирована",
        description: result.message ?? "Демо-оплата выполнена без списания средств.",
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Не удалось перейти к оплате. Попробуйте ещё раз.",
      );
    } finally {
      setPending(null);
    }
  }

  async function toggleCancellation(cancel: boolean) {
    setError(null);
    setPending("action");
    try {
      await api("/api/billing/subscription", {
        method: "PATCH",
        body: JSON.stringify({ action: cancel ? "cancel" : "resume" }),
      });
      toast({
        title: cancel ? "Автопродление отключено" : "Автопродление включено",
        description: cancel
          ? "Доступ сохранится до конца оплаченного периода."
          : "Подписка будет продлеваться автоматически.",
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Не удалось изменить подписку.",
      );
    } finally {
      setPending(null);
    }
  }

  const actionLabel = isActive
    ? "Продлить на 30 дней"
    : access.isTrialing
      ? "Оплатить и сохранить доступ"
      : "Оформить подписку";

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
        <CreditCard className="h-3.5 w-3.5" /> Подписка
      </div>
      <h1 className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-ink sm:text-[30px]">
        Тариф и оплата
      </h1>
      <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-muted">
        Один тариф — все возможности DrosGraph. {formatRub(SINGLE_PLAN.monthlyPrice)} в
        месяц, оплата картой или через СБП. Отменить можно в любой момент.
      </p>

      <div className="mt-6 rounded-2xl border border-line bg-panel p-4 sm:p-5">
        {subscription ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] text-faint">
                {access.isTrialing ? "Пробный период" : "Текущий план"}
              </p>
              <p className="mt-1 text-xl font-semibold tracking-tight text-ink">
                {SINGLE_PLAN.name}
                {access.isTrialing && (
                  <span className="ml-2 badge text-lime">
                    <Sparkles className="h-3 w-3" /> триал
                  </span>
                )}
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted">
                {access.isTrialing
                  ? `Осталось ${access.daysLeft} дн. · завершится ${formatDate(subscription.currentPeriodEnd)}`
                  : isActive
                    ? `Активна до ${formatDate(subscription.currentPeriodEnd)} · оплата ежемесячно`
                    : "Доступ ограничен — оформите подписку ниже"}
              </p>
            </div>
            {isActive && (
              <button
                type="button"
                onClick={() => void toggleCancellation(!subscription.cancelAtPeriodEnd)}
                disabled={pending !== null}
                className={cn(
                  "btn btn-sm shrink-0",
                  subscription.cancelAtPeriodEnd ? "btn-brand" : "btn-ghost",
                )}
              >
                {pending === "action" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {subscription.cancelAtPeriodEnd
                  ? "Возобновить продление"
                  : "Отключить автопродление"}
              </button>
            )}
          </div>
        ) : (
          <p className="text-[12px] leading-5 text-muted">
            Подписки пока нет. Оформите её ниже, чтобы открыть полный доступ.
          </p>
        )}
        {subscription?.cancelAtPeriodEnd && (
          <p className="mt-3 rounded-lg border border-amber/20 bg-amber/[0.05] px-3 py-2 text-[11px] leading-5 text-amber">
            Автопродление отключено. Доступ сохранится до{" "}
            {formatDate(subscription.currentPeriodEnd)}.
          </p>
        )}
      </div>

      {returnedPaymentId && checkingPayment && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-brand/20 bg-brand/[0.05] px-3 py-2.5 text-[12px] text-brand-soft">
          <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
          Проверяем платёж…
        </div>
      )}

      {notice && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber/20 bg-amber/[0.06] px-3 py-2.5 text-[12px] leading-5 text-amber">
          <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {notice}
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] leading-5 text-rose">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="relative flex flex-col rounded-2xl border border-brand/40 bg-gradient-to-b from-brand/[0.09] via-panel to-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
                {SINGLE_PLAN.eyebrow}
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                {SINGLE_PLAN.name}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-[#181126] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-brand-soft">
              <Sparkles className="h-3 w-3" /> всё включено
            </span>
          </div>

          <p className="mt-2 text-[12.5px] leading-6 text-muted">
            {SINGLE_PLAN.description}
          </p>

          <div className="mt-5 flex flex-wrap items-end gap-x-2 gap-y-1">
            <span className="text-[36px] leading-none font-semibold tracking-tight text-ink sm:text-[42px]">
              {formatRub(SINGLE_PLAN.monthlyPrice)}
            </span>
            <span className="mb-1 text-xs text-faint">/ месяц</span>
          </div>
          <p className="mt-1 text-[11px] text-faint">
            7 дней бесплатно · карта не нужна для старта
          </p>

          <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {SINGLE_PLAN.features.map((feature) => (
              <li
                key={feature}
                className="flex gap-2.5 text-[12px] leading-5 text-muted"
              >
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                {feature}
              </li>
            ))}
          </ul>

          <div className="mt-auto pt-6">
            <button
              type="button"
              onClick={() => void checkout()}
              disabled={pending !== null || checkingPayment || mode === "unsupported"}
              className="btn btn-brand w-full"
            >
              {pending === planId ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="h-4 w-4" />
              )}
              {mode === "mock" ? "Активировать демо-подписку" : actionLabel}
              {mode !== "mock" && <ArrowRight className="h-4 w-4" />}
            </button>
            <p className="mt-3 text-center text-[10.5px] leading-4 text-faint">
              {mode === "mock"
                ? "Демо-режим: деньги не списываются."
                : mode === "unsupported"
                  ? "Оплата временно недоступна: проверьте настройки провайдера."
                  : "Оплата на защищённой странице ЮKassa. Карты РФ и СБП."}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-panel p-5">
            <h2 className="text-[13px] font-semibold text-ink">Как проходит оплата</h2>
            <ul className="mt-3 space-y-3 text-[11.5px] leading-5 text-muted">
              <li className="flex gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-brand">
                  <Landmark className="h-3.5 w-3.5" />
                </span>
                <span>
                  <span className="text-ink">Картой или через СБП.</span> Платёж
                  обрабатывает ЮKassa — реквизиты карты не попадают в DrosGraph.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-brand">
                  <Smartphone className="h-3.5 w-3.5" />
                </span>
                <span>
                  <span className="text-ink">СБП без комиссии.</span> После оплаты
                  вернитесь на эту страницу — подписка включится автоматически.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-brand">
                  <Clock3 className="h-3.5 w-3.5" />
                </span>
                <span>
                  <span className="text-ink">Продление раз в 30 дней.</span> Отключить
                  автопродление можно в любой момент — доступ останется до конца периода.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald/15 bg-emerald/[0.03] p-4 text-[11px] leading-5 text-muted">
            <div className="flex items-center gap-2 font-medium text-emerald">
              <ShieldCheck className="h-4 w-4" />
              Безопасная оплата
            </div>
            <p className="mt-2">
              DrosGraph не хранит номера карт и коды из СМС. Мы получаем от ЮKassa
              только подтверждение платежа и его сумму.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
