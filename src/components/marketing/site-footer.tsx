import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { BRAND } from "@/lib/brand";

const COLUMNS = [
  {
    title: "Продукт",
    links: [
      { href: "/#capabilities", label: "Возможности" },
      { href: "/#workflow", label: "Как это работает" },
      { href: "/#pricing", label: "Тарифы" },
      { href: "/login", label: "Демо-режим" },
    ],
  },
  {
    title: "Документы",
    links: [
      { href: "/legal/ethics", label: "Правила этики" },
      { href: "/legal/terms", label: "Условия использования" },
      { href: "/legal/privacy", label: "Конфиденциальность" },
    ],
  },
  {
    title: "Платформа",
    links: [
      { href: "/#roadmap", label: "Планы развития" },
      { href: "/#faq", label: "Вопросы и ответы" },
      { href: `mailto:${BRAND.supportEmail}`, label: "Связаться" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.06] bg-abyss">
      <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm leading-6 text-muted">
              {BRAND.description}
            </p>
            <p className="mt-5 text-xs leading-5 text-faint">
              Только открытые источники и законные методы. Платформа не предназначена
              для доксинга, слежки или нарушения приватности.
            </p>
          </div>

          {COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">
                {column.title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted transition hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.06] pt-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {BRAND.name}. Ранняя версия продукта.
          </p>
          <p className="font-mono text-[11px]">
            веб · 0.1.0 <span className="mx-2 text-line">/</span> десктоп — в разработке
          </p>
        </div>
      </div>
    </footer>
  );
}
