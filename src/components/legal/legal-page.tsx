import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { BRAND } from "@/lib/brand";

export function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <div className="marketing-bg px-5 py-16 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-faint transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          На главную
        </Link>

        <div className="mt-8 flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-brand">
          <FileText className="h-3.5 w-3.5" />
          Документы
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-ink sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-xs text-faint">Обновлено: {updated}</p>

        <div className="mt-6 rounded-xl border border-amber/20 bg-amber/[0.05] px-4 py-3 text-[12px] leading-5 text-amber/90">
          Черновик для ранней версии продукта. Документ не является юридической
          консультацией и должен быть проверен юристом до публичного запуска.
        </div>

        <p className="mt-8 text-[14px] leading-7 text-muted">{intro}</p>

        <div className="prose-dros mt-8 max-w-none">{children}</div>

        <div className="mt-12 border-t border-line pt-6 text-xs text-faint">
          <p>
            Вопросы:{" "}
            <a
              href={`mailto:${BRAND.supportEmail}`}
              className="text-brand-soft underline decoration-brand/30 underline-offset-4"
            >
              {BRAND.supportEmail}
            </a>
          </p>
          <div className="mt-3 flex flex-wrap gap-4">
            <Link href="/legal/terms" className="transition hover:text-ink">
              Условия
            </Link>
            <Link href="/legal/privacy" className="transition hover:text-ink">
              Конфиденциальность
            </Link>
            <Link href="/legal/ethics" className="transition hover:text-ink">
              Этика
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
