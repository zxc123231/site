"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CreditCard,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { api, ApiClientError } from "@/lib/api-client";
import { PLANS, formatRub, type BillingInterval, type PlanId } from "@/lib/plans";
import type { AccessInfo } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

export function BillingManager({ access }: { access: AccessInfo }) {
  const router = useRouter();
  const { toast } = useToast();
  const [interval, setInterval] = useState<BillingInterval>(
    access.subscription?.interval ?? "month",
  );
  const [pending, setPending] = useState<PlanId | "action" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subscription = access.subscription;
  const currentPlan = subscription?.planId;
  const isActive = subscription?.status === "active";

  async function checkout(planId: PlanId) {
    setError(null);
    setPending(planId);
    try {
      const res = await api<{ message: string }>("/api/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ planId, interval }),
      });
      toast({ title: "Подписка оформлена", description: res.message });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Не удалось оформить подписку.");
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
      setError(caught instanceof ApiClientError ? caught.message : "Не удалось изменить подписку.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
        <CreditCard className="h-3.5 w-3.5" /> Подписка
      </div>
      <h1 className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-ink sm:text-[30px]">
        Тариф и оплата
      </h1>
      <p className="mt-1.5 text-[13px] text-muted">
        Управляйте планом. Сейчас работает демо-режим оплаты — средства не списываются.
      </p>

      {/* Текущий статус */}
      <div className="mt-6 rounded-2xl border border-line bg-panel p-5">
        {subscription ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] text-faint">
                {access.isTrialing ? "Пробный период" : "Текущий план"}
              </p>
              <p className="mt-1 text-xl font-semibold tracking-tight text-ink">
                {PLANS.find((plan) => plan.id === subscription.planId)?.name ?? subscription.planId}
                {access.isTrialing && (
                  <span className="ml-2 badge text-lime">
                    <Sparkles className="h-3 w-3" /> триал
                  </span>
                )}
              </p>
              <p className="mt-1 text-[11px] text-muted">
                {access.isTrialing
                  ? `Осталось ${access.daysLeft} дн. · завершится ${formatDate(subscription.currentPeriodEnd)}`
                  : isActive
                    ? `Активна до ${formatDate(subscription.currentPeriodEnd)} · ${subscription.interval === "year" ? "годовая" : "месячная"} оплата`
                    : "Доступ ограничен — оформите план ниже"}
              </p>
            </div>
            {isActive && (
              <button
                type="button"
                onClick={() => void toggleCancellation(!subscription.cancelAtPeriodEnd)}
                disabled={pending !== null}
                className={cn("btn btn-sm shrink-0", subscription.cancelAtPeriodEnd ? "btn-brand" : "btn-ghost")}
              >
                {pending === "action" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {subscription.cancelAtPeriodEnd ? "Возобновить продление" : "Отключить автопродление"}
              </button>
            )}
          </div>
        ) : (
          <p className="text-[12px] text-muted">
            Подписки пока нет. Выберите тариф ниже, чтобы открыть полный доступ.
          </p>
        )}
        {subscription?.cancelAtPeriodEnd && (
          <p className="mt-3 rounded-lg border border-amber/20 bg-amber/[0.05] px-3 py-2 text-[11px] text-amber">
            Автопродление отключено. Доступ сохранится до {formatDate(subscription.currentPeriodEnd)}.
          </p>
        )}
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] text-rose">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Переключатель периода */}
      <div className="mt-8 flex justify-center">
        <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-panel p-1">
          <button
            type="button"
            onClick={() => setInterval("month")}
            className={cn(
              "rounded-lg px-4 py-2 text-xs font-medium transition",
              interval === "month" ? "bg-white/[0.08] text-ink" : "text-muted hover:text-ink",
            )}
            aria-pressed={interval === "month"}
          >
            Помесячно
          </button>
          <button
            type="button"
            onClick={() => setInterval("year")}
            className={cn(
              "flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition",
              interval === "year" ? "bg-white/[0.08] text-ink" : "text-muted hover:text-ink",
            )}
            aria-pressed={interval === "year"}
          >
            На год
            <span className="rounded-full bg-lime/10 px-1.5 py-0.5 text-[9px] font-semibold text-lime">−17%</span>
          </button>
        </div>
      </div>

      {/* Планы */}
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const price = interval === "year" ? plan.yearlyPrice : plan.monthlyPrice;
          const isCurrent = isActive && currentPlan === plan.id && subscription?.interval === interval;
          return (
            <div
              key={plan.id}
              className={cn(
                "relative flex flex-col rounded-2xl border p-6 transition",
                plan.highlight
                  ? "border-brand/40 bg-gradient-to-b from-brand/[0.09] via-panel to-panel"
                  : "border-line bg-panel/70",
              )}
            >
              {plan.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-[#181126] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-brand-soft">
                    <Sparkles className="h-3 w-3" /> Популярный
                  </span>
                </div>
              )}
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">{plan.eyebrow}</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-ink">{plan.name}</h3>
              <p className="mt-2 min-h-10 text-[12.5px] leading-5 text-muted">{plan.description}</p>
              <div className="mt-5 flex items-end gap-1.5">
                <span className="text-[34px] font-semibold tracking-tight text-ink">{formatRub(price)}</span>
                <span className="mb-1.5 text-xs text-faint">/ {interval === "year" ? "год" : "мес"}</span>
              </div>

              <button
                type="button"
                onClick={() => void checkout(plan.id)}
                disabled={pending !== null || isCurrent}
                className={cn("btn mt-5 w-full", plan.highlight ? "btn-brand" : "btn-ghost")}
              >
                {pending === plan.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isCurrent ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
                {isCurrent ? "Текущий план" : `Оформить «${plan.name}»`}
              </button>

              <div className="my-5 h-px bg-line-soft" />
              <ul className="space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2.5 text-[12px] leading-5 text-muted">
                    <Check className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", plan.highlight ? "text-brand" : "text-faint")} />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex items-start gap-2 rounded-xl border border-emerald/15 bg-emerald/[0.03] px-4 py-3 text-[11.5px] leading-5 text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
        Демо-оплата активирует план мгновенно и не требует карты. Подключение реального
        платёжного провайдера (ЮKassa / CloudPayments / Stripe) — следующий этап.
      </div>
    </div>
  );
}
