"use client";

import Link from "next/link";
import { ArrowUpRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { formatRub, SINGLE_PLAN } from "@/lib/plans";

export function PricingCards() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="relative overflow-hidden rounded-3xl border border-brand/40 bg-gradient-to-b from-brand/[0.1] via-panel to-panel p-6 shadow-[0_0_100px_-40px_rgba(139,92,246,0.65)] sm:p-8">
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-[#181126] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-brand-soft">
              <Sparkles className="h-3 w-3" /> {SINGLE_PLAN.eyebrow}
            </div>
            <h3 className="mt-4 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {SINGLE_PLAN.name}
            </h3>
            <p className="mt-2 max-w-md text-[13px] leading-6 text-muted">
              {SINGLE_PLAN.description}
            </p>
          </div>

          <div className="shrink-0 sm:text-right">
            <div className="flex items-end gap-1.5 sm:justify-end">
              <span className="text-[42px] leading-none font-semibold tracking-tight text-ink sm:text-[48px]">
                {formatRub(SINGLE_PLAN.monthlyPrice)}
              </span>
              <span className="mb-1 text-xs text-faint">/ месяц</span>
            </div>
            <p className="mt-1.5 text-[11px] text-faint">
              7 дней бесплатно · карта не нужна
            </p>
          </div>
        </div>

        <div className="relative mt-6 grid gap-2.5 sm:grid-cols-2">
          {SINGLE_PLAN.features.map((feature) => (
            <div key={feature} className="flex gap-2.5 text-[12.5px] leading-5 text-muted">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
              {feature}
            </div>
          ))}
        </div>

        <div className="relative mt-7 flex flex-col gap-3 border-t border-line-soft pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-medium text-ink">
              Полный доступ ко всем возможностям
            </p>
            <p className="mt-1 text-[11px] text-faint">
              Оплата картой или через СБП · отмена в любой момент
            </p>
          </div>
          <Link
            href={`/register?plan=${SINGLE_PLAN.id}`}
            className="btn btn-primary w-full shrink-0 sm:w-auto"
          >
            Начать бесплатно
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-5 flex items-start justify-center gap-2 text-center text-[11px] leading-5 text-faint">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
        Оплата проходит через ЮKassa. DrosGraph не хранит реквизиты карты.
      </div>
    </div>
  );
}
