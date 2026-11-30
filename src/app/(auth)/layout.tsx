import Link from "next/link";
import { ArrowLeft, Check, Fingerprint, Network, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="grid min-h-dvh bg-void lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden border-r border-white/[0.06] lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_20%,rgba(139,92,246,0.2),transparent_55%),radial-gradient(ellipse_at_85%_75%,rgba(34,211,238,0.08),transparent_55%)]" />
        <div className="grid-lines absolute inset-0 opacity-40" />
        <div className="noise absolute inset-0" />

        <div className="relative flex items-center justify-between p-10">
          <Logo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-faint transition hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            На сайт
          </Link>
        </div>

        <div className="relative flex flex-1 flex-col justify-center px-10 pb-10 xl:px-16">
          <div className="max-w-md">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10px] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-soft" />
              OSINT-пространство
            </div>
            <h2 className="mt-6 text-[38px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink xl:text-[46px]">
              Хорошее исследование начинается с{" "}
              <span className="text-gradient">вопроса.</span>
            </h2>
            <p className="mt-5 max-w-sm text-[14px] leading-7 text-muted">
              DrosGraph держит вместе заметки, сущности, связи и проверки — чтобы вы
              видели картину, а не набор вкладок.
            </p>

            <div className="mt-8 space-y-3">
              {[
                { icon: Network, text: "Граф связей, который собирается из ваших заметок" },
                { icon: Fingerprint, text: "Извлечение IOC и проверка публичной инфраструктуры" },
                { icon: ShieldCheck, text: "Только открытые источники и законные методы" },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-3 text-[12px] text-muted">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-brand">
                    <item.icon className="h-3.5 w-3.5" />
                  </span>
                  {item.text}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-14 max-w-md rounded-2xl border border-white/[0.07] bg-[#0a0d14]/70 p-5 backdrop-blur">
            <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-faint">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              демо-расследование
            </div>
            <p className="mt-3 font-mono text-[13px] text-ink/90">
              Операция «Меридиан»
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {["9 сущностей", "6 заметок", "7 связей", "2 проекта"].map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-white/[0.06] bg-black/20 px-2 py-1 font-mono text-[9px] text-faint"
                >
                  {tag}
                </span>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 text-[10px] text-emerald">
              <Check className="h-3 w-3" />
              Загружается вместе с демо-аккаунтом
            </div>
          </div>
        </div>

        <div className="relative border-t border-white/[0.05] px-10 py-5 text-[10px] text-faint">
          Только открытые источники · проверяемость · минимизация данных
        </div>
      </div>

      <div className="relative flex min-h-dvh flex-col">
        <div className="flex items-center justify-between p-5 lg:hidden">
          <Logo />
          <Link href="/" className="text-xs text-faint">
            На сайт
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
        <div className="px-5 py-5 text-center text-[10px] text-faint lg:px-8">
          © {new Date().getFullYear()} DrosGraph · ранняя версия
        </div>
      </div>
    </div>
  );
}
