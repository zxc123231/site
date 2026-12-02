"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { CommandPalette } from "@/components/app/command-palette";
import { NewInvestigationButton } from "@/components/app/new-investigation-button";
import { ToastProvider } from "@/components/ui/toast";
import { getPlan } from "@/lib/plans";
import type { AccessInfo, PublicUser } from "@/lib/types";
import { cn, formatDate, initials, pluralize } from "@/lib/utils";

interface AppShellProps {
  user: PublicUser;
  access: AccessInfo;
  investigations: Array<{ id: string; name: string; color: string }>;
  children: React.ReactNode;
}

function planStatus(access: AccessInfo) {
  const subscription = access.subscription;
  if (!subscription) {
    return { label: "Нет подписки", tone: "text-faint", sub: "Оформить план" };
  }
  if (access.isTrialing) {
    return {
      label: "Пробный период",
      tone: "text-lime",
      sub: `${access.daysLeft ?? 0} ${pluralize(access.daysLeft ?? 0, "день", "дня", "дней")} осталось`,
    };
  }
  if (subscription.status === "active") {
    return {
      label: getPlan(subscription.planId)?.name ?? subscription.planId,
      tone: "text-emerald",
      sub: `Активна до ${formatDate(subscription.currentPeriodEnd)}`,
    };
  }
  return { label: "Доступ ограничен", tone: "text-rose", sub: "Оформить план" };
}

export function AppShell(props: AppShellProps) {
  return (
    <ToastProvider>
      <ShellInner {...props} />
    </ToastProvider>
  );
}

function ShellInner({ user, access, investigations, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const status = planStatus(access);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  const sectionTitle = pathname.startsWith("/investigations")
    ? "Исследование"
    : pathname.startsWith("/billing")
      ? "Подписка"
      : pathname.startsWith("/settings")
        ? "Настройки"
        : "Обзор";

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-line px-4">
        <Logo href="/dashboard" />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-faint transition hover:bg-white/[0.05] hover:text-ink lg:hidden"
            aria-label="Закрыть меню"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="p-3">
        <NewInvestigationButton
          className="w-full"
          controlledOpen={createOpen}
          onOpenChange={setCreateOpen}
        />
      </div>

      <nav className="space-y-0.5 px-2">
        <Link
          href="/dashboard"
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] transition lg:py-2",
            pathname === "/dashboard"
              ? "bg-white/[0.06] text-ink"
              : "text-muted hover:bg-white/[0.035] hover:text-ink",
          )}
        >
          <LayoutDashboard className="h-4 w-4" />
          Обзор
        </Link>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] text-muted transition hover:bg-white/[0.035] hover:text-ink lg:py-2"
        >
          <Search className="h-4 w-4" />
          Поиск
          <span className="ml-auto flex items-center gap-1">
            <kbd className="kbd">⌘</kbd>
            <kbd className="kbd">K</kbd>
          </span>
        </button>
        <Link
          href="/billing"
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] transition lg:py-2",
            pathname.startsWith("/billing")
              ? "bg-white/[0.06] text-ink"
              : "text-muted hover:bg-white/[0.035] hover:text-ink",
          )}
        >
          <CreditCard className="h-4 w-4" />
          Подписка
        </Link>
        <Link
          href="/settings"
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] transition lg:py-2",
            pathname.startsWith("/settings")
              ? "bg-white/[0.06] text-ink"
              : "text-muted hover:bg-white/[0.035] hover:text-ink",
          )}
        >
          <Settings className="h-4 w-4" />
          Настройки
        </Link>
      </nav>

      <div className="mt-5 flex items-center justify-between px-4">
        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
          Исследования
        </p>
        <span className="font-mono text-[9px] text-faint">{investigations.length}</span>
      </div>

      <div className="app-scroll mt-1 flex-1 px-2 pb-3">
        {investigations.length === 0 && (
          <p className="px-3 py-3 text-[11px] leading-5 text-faint">
            Пока пусто. Создайте первое исследование.
          </p>
        )}
        <div className="space-y-0.5">
          {investigations.map((investigation) => {
            const active = pathname.startsWith(`/investigations/${investigation.id}`);
            return (
              <Link
                key={investigation.id}
                href={`/investigations/${investigation.id}`}
                className={cn(
                  "group flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[12px] transition lg:py-2",
                  active
                    ? "bg-white/[0.055] text-ink"
                    : "text-muted hover:bg-white/[0.03] hover:text-ink",
                )}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: investigation.color }}
                />
                <span className="truncate">{investigation.name}</span>
                {active && <ChevronRight className="ml-auto h-3 w-3 text-faint" />}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="border-t border-line p-3">
        <Link
          href="/billing"
          className="block rounded-xl border border-line bg-white/[0.02] p-3 transition hover:border-brand/25 hover:bg-brand/[0.04]"
        >
          <div className="flex items-center justify-between">
            <p className={cn("text-[11px] font-medium", status.tone)}>{status.label}</p>
            {access.isTrialing && <Sparkles className="h-3 w-3 text-lime" />}
          </div>
          <p className="mt-1 text-[10px] text-faint">{status.sub}</p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={cn(
                "h-full rounded-full",
                access.hasAccess ? "bg-gradient-to-r from-brand to-cyan" : "bg-rose/60",
              )}
              style={{
                width: access.isTrialing
                  ? `${Math.max(6, Math.min(100, ((access.daysLeft ?? 0) / 7) * 100))}%`
                  : access.hasAccess
                    ? "100%"
                    : "8%",
              }}
            />
          </div>
        </Link>

        <div className="mt-3 flex items-center gap-2 px-1">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-gradient-to-br from-brand/25 to-cyan/15 text-[10px] font-semibold text-ink">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-medium text-ink">{user.name}</p>
            <p className="truncate text-[9.5px] text-faint">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex h-10 w-10 items-center justify-center rounded-md text-faint transition hover:bg-white/[0.05] hover:text-rose lg:h-7 lg:w-7"
            aria-label="Выйти из аккаунта"
            title="Выйти"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-void">
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Закрыть меню"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[248px] border-r border-line bg-[#080a10] transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {sidebar}
      </aside>

      <div className="min-h-dvh min-w-0 overflow-x-clip lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-[60px] items-center gap-3 border-b border-line bg-void/85 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="btn btn-subtle h-11 w-11 shrink-0 p-0 lg:hidden"
            aria-label="Открыть меню"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            <LogoMark className="h-7 w-7 shrink-0" />
            <span className="truncate text-[12px] font-semibold tracking-[0.14em] text-ink">
              DrosGraph
            </span>
          </div>

          <div className="hidden items-center gap-1.5 text-[11px] text-faint lg:flex">
            <span>Рабочее пространство</span>
            <span className="text-line">/</span>
            <span className="text-ink/80">{sectionTitle}</span>
          </div>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="ml-auto hidden h-9 max-w-[340px] flex-1 items-center gap-2 rounded-lg border border-line bg-white/[0.02] px-3 text-left text-[11px] text-faint transition hover:border-[#2c3446] hover:bg-white/[0.035] sm:flex sm:w-[220px] sm:flex-none lg:w-[280px]"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Поиск по пространству…</span>
            <span className="md:hidden">Поиск</span>
            <span className="ml-auto hidden items-center gap-1 lg:flex">
              <kbd className="kbd">⌘</kbd>
              <kbd className="kbd">K</kbd>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="btn btn-subtle ml-auto h-11 w-11 shrink-0 p-0 sm:hidden"
            aria-label="Поиск по пространству"
          >
            <Search className="h-5 w-5" />
          </button>

          <Link
            href="/legal/ethics"
            className="hidden h-8 items-center gap-1.5 rounded-lg border border-emerald/15 bg-emerald/[0.04] px-2.5 text-[10px] text-emerald/90 transition hover:bg-emerald/[0.08] md:flex"
            title="Только открытые источники"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            легальный OSINT
          </Link>


        </header>

        {!access.hasAccess && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose/20 bg-rose/[0.06] px-4 py-2.5 text-[11px] text-rose sm:px-6">
            <span>
              Пробный период завершён. Рабочее пространство доступно в режиме чтения.
            </span>
            <Link href="/billing" className="font-medium underline underline-offset-2">
              Оформить подписку
            </Link>
          </div>
        )}

        {access.hasAccess &&
          access.isTrialing &&
          (access.daysLeft ?? 0) <= 2 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber/15 bg-amber/[0.05] px-4 py-2 text-[11px] text-amber sm:px-6">
              <span>
                Пробный период заканчивается через {access.daysLeft}{" "}
                {pluralize(access.daysLeft ?? 0, "день", "дня", "дней")}. Данные сохранятся
                в режиме чтения.
              </span>
              <Link href="/billing" className="font-medium underline underline-offset-2">
                Оформить подписку
              </Link>
            </div>
          )}

        <main className="min-h-[calc(100dvh-60px)]">{children}</main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onCreate={() => setCreateOpen(true)}
      />
    </div>
  );
}
