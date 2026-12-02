"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";

const NAV = [
  { href: "/#capabilities", label: "Возможности" },
  { href: "/#workflow", label: "Как работает" },
  { href: "/#pricing", label: "Тариф" },
  { href: "/#ethics", label: "Этика" },
  { href: "/#faq", label: "Вопросы" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-void/75 backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-5 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-[13px] font-medium text-muted transition hover:bg-white/[0.04] hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link href="/login" className="btn btn-subtle btn-sm">
            Войти
          </Link>
          <Link href="/register" className="btn btn-primary btn-sm">
            Начать бесплатно
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm lg:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-white/[0.06] bg-void/98 px-5 pb-6 pt-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/login"
              className="btn btn-ghost"
              onClick={() => setOpen(false)}
            >
              Войти
            </Link>
            <Link
              href="/register"
              className="btn btn-primary"
              onClick={() => setOpen(false)}
            >
              Регистрация
            </Link>
          </div>
          <nav className="mt-3 flex flex-col">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-sm text-muted transition hover:bg-white/[0.04] hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
