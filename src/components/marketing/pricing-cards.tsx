"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Check, Sparkles } from "lucide-react";
import {
  PLANS,
  formatRub,
  type BillingInterval,
} from "@/lib/plans";
import { cn } from "@/lib/utils";

export function PricingCards() {
  const [interval, setInterval] = useState<BillingInterval>("month");

  return (
    <div>
      <div className="flex flex-col items-center gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-panel p-1">
          <button
            type="button"
            onClick={() => setInterval("month")}
            className={cn(
              "rounded-lg px-4 py-2 text-xs font-medium transition",
              interval === "month"
                ? "bg-white/[0.08] text-ink shadow-sm"
                : "text-muted hover:text-ink",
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
              interval === "year"
                ? "bg-white/[0.08] text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
            aria-pressed={interval === "year"}
          >
            На год
            <span className="rounded-full bg-lime/10 px-1.5 py-0.5 text-[9px] font-semibold text-lime">
              −17%
            </span>
          </button>
        </div>
        <p className="text-xs text-faint">
          {interval === "year"
            ? "Два месяца в подарок при оплате за год."
            : "Начните с 7 дней бесплатно. Карта не нужна."}
        </p>
      </div>

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const price = interval === "year" ? plan.yearlyPrice : plan.monthlyPrice;
          const monthlyEquivalent = interval === "year" ? Math.round(plan.yearlyPrice / 12) : plan.monthlyPrice;

          return (
            <div
              key={plan.id}
              className={cn(
                "relative flex flex-col rounded-2xl border p-6 transition",
                plan.highlight
                  ? "border-brand/40 bg-gradient-to-b from-brand/[0.09] via-panel to-panel shadow-[0_0_80px_-30px_rgba(139,92,246,0.55)]"
                  : "border-line bg-panel/70 hover:border-line/80 hover:bg-panel",
              )}
            >
              {plan.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-[#181126] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-brand-soft">
                    <Sparkles className="h-3 w-3" />
                    Выбор аналитиков
                  </span>
                </div>
              )}

              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
                    {plan.eyebrow}
                  </p>
                  <h3 className="mt-2 text-xl font-semibold tracking-tight text-ink">
                    {plan.name}
                  </h3>
                </div>
                <span className="rounded-md border border-line bg-black/20 px-2 py-1 font-mono text-[10px] text-faint">
                  {plan.limits.members === 1 ? "1 место" : `${plan.limits.members} мест`}
                </span>
              </div>

              <p className="mt-2 min-h-10 text-[13px] leading-5 text-muted">
                {plan.description}
              </p>

              <div className="mt-5 flex items-end gap-1.5">
                <span className="text-[36px] font-semibold tracking-tight text-ink">
                  {formatRub(price)}
                </span>
                <span className="mb-1.5 text-xs text-faint">
                  / {interval === "year" ? "год" : "мес"}
                </span>
              </div>
              <p className="mt-1 h-4 text-[11px] text-faint">
                {interval === "year"
                  ? `≈ ${formatRub(monthlyEquivalent)} в месяц`
                  : "Оплата ежемесячно, отмена в любой момент"}
              </p>

              <Link
                href={`/register?plan=${plan.id}&interval=${interval}`}
                className={cn(
                  "btn mt-6 w-full",
                  plan.highlight ? "btn-primary" : "btn-ghost",
                )}
              >
                Выбрать «{plan.name}»
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              <div className="my-6 h-px bg-line-soft" />

              <ul className="space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2.5 text-[12.5px] leading-5 text-muted">
                    <Check
                      className={cn(
                        "mt-0.5 h-3.5 w-3.5 shrink-0",
                        plan.highlight ? "text-brand" : "text-faint",
                      )}
                    />
                    {feature}
                  </li>
                ))}
              </ul>

              <p className="mt-auto pt-6 text-[11px] text-faint">
                {plan.limits.investigations === "unlimited"
                  ? "Неограниченные исследования"
                  : `До ${plan.limits.investigations} исследований`}{" "}
                · {plan.limits.storage}
              </p>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-[11px] leading-5 text-faint">
        Сейчас активен демо-режим оплаты: подписка включается без списания средств.
        Подключение платёжного провайдера — следующий этап.
      </p>
    </div>
  );
}
