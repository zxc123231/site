"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  CreditCard,
  FileText,
  FolderSearch,
  Loader2,
  Network,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { ENTITY_META } from "@/lib/entity-meta";
import type { SearchResults } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  sub?: string;
  href?: string;
  color?: string;
  icon?: React.ComponentType<{ className?: string }>;
  action?: "create";
}

export function CommandPalette({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setResults(null);
    setError(null);
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setLoading(false);
      setError(null);
      setActive(0);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (response.status === 401) throw new Error("Сессия истекла. Обновите страницу.");
        if (!response.ok) throw new Error("Поиск временно недоступен.");
        const data = (await response.json()) as SearchResults;
        setResults(data);
        setActive(0);
      } catch (caught) {
        if ((caught as Error).name !== "AbortError") {
          setError(caught instanceof Error ? caught.message : "Ошибка поиска");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const items = useMemo<PaletteItem[]>(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return [
        {
          id: "create",
          group: "Действия",
          label: "Создать исследование",
          sub: "Новый рабочий проект",
          icon: Plus,
          action: "create",
        },
        {
          id: "dashboard",
          group: "Навигация",
          label: "Обзор",
          sub: "Все исследования и статистика",
          href: "/dashboard",
          icon: FolderSearch,
        },
        {
          id: "billing",
          group: "Навигация",
          label: "Подписка и тариф",
          sub: "План, оплата и статус доступа",
          href: "/billing",
          icon: CreditCard,
        },
        {
          id: "settings",
          group: "Навигация",
          label: "Настройки аккаунта",
          sub: "Профиль и безопасность",
          href: "/settings",
          icon: Settings,
        },
        {
          id: "ethics",
          group: "Навигация",
          label: "Правила этики",
          sub: "Границы допустимого в OSINT",
          href: "/legal/ethics",
          icon: ShieldCheck,
        },
      ];
    }

    if (!results) return [];
    const list: PaletteItem[] = [];
    for (const investigation of results.investigations) {
      list.push({
        id: `inv-${investigation.id}`,
        group: "Исследования",
        label: investigation.name,
        sub: investigation.description || "Без описания",
        href: `/investigations/${investigation.id}`,
        icon: FolderSearch,
      });
    }
    for (const note of results.notes) {
      list.push({
        id: `note-${note.id}`,
        group: "Заметки",
        label: note.title,
        sub: note.investigationName,
        href: `/investigations/${note.investigationId}?tab=notes&note=${note.id}`,
        icon: FileText,
      });
    }
    for (const entity of results.entities) {
      list.push({
        id: `entity-${entity.id}`,
        group: "Сущности",
        label: entity.name,
        sub: `${ENTITY_META[entity.type]?.label ?? entity.type} · ${entity.investigationName}`,
        href: `/investigations/${entity.investigationId}?tab=entities&entity=${entity.id}`,
        color: ENTITY_META[entity.type]?.color,
        icon: Network,
      });
    }
    return list;
  }, [query, results]);

  useEffect(() => {
    if (active >= items.length) setActive(0);
  }, [items.length, active]);

  function run(item: PaletteItem) {
    onClose();
    if (item.action === "create") {
      onCreate();
      return;
    }
    if (item.href) router.push(item.href);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => (items.length ? (value + 1) % items.length : 0));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => (items.length ? (value - 1 + items.length) % items.length : 0));
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const item = items[active];
      if (item) run(item);
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  if (!open) return null;

  const groups = items.reduce<Record<string, PaletteItem[]>>((accumulator, item) => {
    accumulator[item.group] = accumulator[item.group] ?? [];
    accumulator[item.group].push(item);
    return accumulator;
  }, {});

  let flatIndex = 0;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-start justify-center bg-black/70 px-4 pt-[10vh] backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Глобальный поиск"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-[#0b0e15] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.95)]">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-faint" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Поиск заметок, сущностей, исследований…"
            className="h-8 w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
            aria-label="Поисковый запрос"
          />
          {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand" />}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-line px-1.5 py-0.5 text-[10px] text-faint transition hover:text-ink"
            aria-label="Закрыть поиск"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {query.trim().length < 2 && (
            <div className="flex items-center gap-2 px-3 py-2 text-[10px] text-faint">
              <Sparkles className="h-3 w-3 text-brand" />
              Введите минимум 2 символа для поиска по рабочим данным
            </div>
          )}

          {error && (
            <div className="mx-2 my-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2 text-[12px] text-rose">
              {error}
            </div>
          )}

          {query.trim().length >= 2 && !loading && items.length === 0 && !error && (
            <div className="px-3 py-10 text-center">
              <p className="text-[12px] text-muted">Ничего не найдено</p>
              <p className="mt-1 text-[10px] text-faint">Попробуйте другое название или домен</p>
            </div>
          )}

          {Object.entries(groups).map(([group, groupItems]) => (
            <div key={group} className="mb-1">
              <p className="px-3 pb-1 pt-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                {group}
              </p>
              {groupItems.map((item) => {
                const index = flatIndex++;
                const Icon = item.icon ?? FileText;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActive(index)}
                    onClick={() => run(item)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition",
                      active === index
                        ? "bg-white/[0.06]"
                        : "hover:bg-white/[0.03]",
                    )}
                    aria-selected={active === index}
                    role="option"
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-white/[0.02]"
                      style={item.color ? { color: item.color } : undefined}
                    >
                      <Icon className="h-3.5 w-3.5 text-current" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] text-ink">{item.label}</span>
                      {item.sub && (
                        <span className="block truncate text-[10px] text-faint">{item.sub}</span>
                      )}
                    </span>
                    <ArrowUpRight
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 text-faint transition",
                        active === index ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[10px] text-faint">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="kbd">↑</kbd>
              <kbd className="kbd">↓</kbd>
              навигация
            </span>
            <span className="flex items-center gap-1">
              <kbd className="kbd">↵</kbd>
              открыть
            </span>
          </span>
          <button type="button" onClick={onClose} className="flex items-center gap-1 hover:text-ink">
            <X className="h-3 w-3" />
            закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
