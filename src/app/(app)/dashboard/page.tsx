import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  FileText,
  FolderSearch,
  Network,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  CreditCard,
  ChevronRight,
} from "lucide-react";
import { NewInvestigationButton } from "@/components/app/new-investigation-button";
import { getDashboardData } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { getAccessInfo } from "@/lib/subscription";
import { getPlan } from "@/lib/plans";
import { formatDate, formatDateTime, pluralize, truncate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Обзор",
};

function greeting(name: string) {
  const first = name.split(/\s+/)[0] ?? name;
  return `С возвращением, ${first}`;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; new?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const access = getAccessInfo(user.id);
  const data = getDashboardData(user.id);
  const plan = access.subscription ? getPlan(access.subscription.planId) : undefined;

  const today = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  const stats = [
    {
      label: "Исследования",
      value: data.totals.investigations,
      icon: FolderSearch,
      color: "text-brand",
      sub: "рабочих проектов",
    },
    {
      label: "Заметки",
      value: data.totals.notes,
      icon: FileText,
      color: "text-cyan",
      sub: "связанных записей",
    },
    {
      label: "Сущности",
      value: data.totals.entities,
      icon: Network,
      color: "text-lime",
      sub: "объектов в графе",
    },
    {
      label: "Высокий риск",
      value: data.totals.highRisk,
      icon: ShieldAlert,
      color: "text-rose",
      sub: "требуют внимания",
    },
  ];

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {params.welcome === "1" && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-brand/20 bg-gradient-to-r from-brand/[0.09] via-panel to-panel p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-brand">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-medium text-ink">
                Аккаунт создан. Пробный период «{plan?.name ?? "Аналитик"}» уже идёт.
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted">
                Мы добавили стартовое исследование с примерами и методологией. Данные
                можно менять как угодно.
              </p>
            </div>
          </div>
          {data.investigations[0] && (
            <Link
              href={`/investigations/${data.investigations[0].id}`}
              className="btn btn-ghost btn-sm shrink-0"
            >
              Открыть исследование
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
            {today}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-ink sm:text-[30px]">
            {greeting(user.name)}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">
            Здесь собрана картина ваших текущих исследований.
          </p>
        </div>
        <NewInvestigationButton />
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-line bg-panel/70 p-4 transition hover:border-[#2b3345]"
          >
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.1em] text-faint">{stat.label}</p>
              <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
            </div>
            <p className="mt-3 font-mono text-[26px] leading-none tracking-tight text-ink">
              {stat.value}
            </p>
            <p className="mt-2 text-[10px] text-faint">{stat.sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-7 grid gap-6 xl:grid-cols-[1.65fr_1fr]">
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-ink">Исследования</h2>
            <span className="font-mono text-[10px] text-faint">
              {data.investigations.length}
            </span>
          </div>

          {data.investigations.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-line bg-panel/30 px-6 py-16 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-panel text-brand">
                <FolderSearch className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-[15px] font-medium text-ink">Пока нет исследований</h3>
              <p className="mx-auto mt-1.5 max-w-sm text-[12px] leading-5 text-muted">
                Создайте проект, добавьте заметку и сущности — граф соберётся сам.
              </p>
              <div className="mt-5 flex justify-center">
                <NewInvestigationButton variant="ghost" />
              </div>
            </div>
          ) : (
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {data.investigations.map((investigation) => (
                <Link
                  key={investigation.id}
                  href={`/investigations/${investigation.id}`}
                  className="group relative overflow-hidden rounded-2xl border border-line bg-panel p-4 transition hover:border-[#303a4e] hover:bg-[#0e121a]"
                >
                  <span
                    className="absolute inset-x-0 top-0 h-[2px] opacity-80"
                    style={{ backgroundColor: investigation.color }}
                  />
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white/[0.02]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: investigation.color }}
                        />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-[13px] font-medium text-ink">
                          {investigation.name}
                        </h3>
                        <p className="mt-0.5 text-[9.5px] text-faint">
                          обновлено {formatDate(investigation.updatedAt)}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-faint transition group-hover:text-brand" />
                  </div>

                  <p className="mt-3 min-h-10 text-[11.5px] leading-5 text-muted">
                    {investigation.description
                      ? truncate(investigation.description, 130)
                      : "Без описания"}
                  </p>

                  <div className="mt-4 flex items-center gap-4 border-t border-line-soft pt-3 text-[10px] text-faint">
                    <span className="flex items-center gap-1.5">
                      <FileText className="h-3 w-3" />
                      {investigation.noteCount}{" "}
                      {pluralize(investigation.noteCount, "заметка", "заметки", "заметок")}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Network className="h-3 w-3" />
                      {investigation.entityCount}{" "}
                      {pluralize(investigation.entityCount, "сущность", "сущности", "сущностей")}
                    </span>
                  </div>
                </Link>
              ))}

              <NewInvestigationButton
                variant="ghost"
                className="group flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-transparent text-center transition hover:border-brand/30 hover:bg-brand/[0.03]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-panel text-faint transition group-hover:border-brand/25 group-hover:text-brand">
                  <Plus className="h-4 w-4" />
                </span>
                <span className="text-[11.5px] font-medium text-muted transition group-hover:text-ink">
                  Новое исследование
                </span>
              </NewInvestigationButton>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-panel p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[12px] font-semibold text-ink">Последние заметки</h2>
              <Clock className="h-3.5 w-3.5 text-faint" />
            </div>
            {data.recentNotes.length === 0 ? (
              <p className="mt-4 text-[11px] leading-5 text-faint">
                Заметки появятся здесь, когда вы начнёте работу.
              </p>
            ) : (
              <div className="mt-3 space-y-0.5">
                {data.recentNotes.map((note) => (
                  <Link
                    key={note.id}
                    href={`/investigations/${note.investigationId}?tab=notes&note=${note.id}`}
                    className="group flex items-start gap-2.5 rounded-lg px-2 py-2 transition hover:bg-white/[0.035]"
                  >
                    <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] text-ink/90 group-hover:text-ink">
                        {note.title}
                      </p>
                      <p className="mt-0.5 truncate text-[9.5px] text-faint">
                        {note.investigationName} · {formatDateTime(note.updatedAt)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-panel">
            <div className="border-b border-line px-4 py-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[12px] font-semibold text-ink">Подписка</h2>
                <CreditCard className="h-3.5 w-3.5 text-faint" />
              </div>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-muted">
                {access.isTrialing ? "Пробный период" : plan?.name ?? "Нет активного плана"}
              </p>
              <p className="mt-1 text-lg font-semibold tracking-tight text-ink">
                {access.hasAccess
                  ? access.isTrialing
                    ? `${access.daysLeft} ${pluralize(access.daysLeft ?? 0, "день", "дня", "дней")} доступа`
                    : plan?.name ?? "Активна"
                  : "Режим чтения"}
              </p>
              {access.subscription && (
                <p className="mt-1 text-[10px] text-faint">
                  {access.subscription.status === "trialing" ? "Завершится" : "Продление"}{" "}
                  {formatDate(access.subscription.currentPeriodEnd)}
                </p>
              )}
              <Link href="/billing" className="btn btn-ghost btn-sm mt-4 w-full">
                {access.hasAccess ? "Управлять подпиской" : "Выбрать тариф"}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald/15 bg-emerald/[0.03] p-4">
            <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.12em] text-emerald/90">
              <ShieldCheck className="h-3.5 w-3.5" />
              Правило работы
            </div>
            <p className="mt-2 text-[11.5px] leading-5 text-muted">
              Каждый факт — с источником и датой среза. Гипотеза не становится выводом
              без проверки.
            </p>
            <Link
              href="/legal/ethics"
              className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium text-emerald transition hover:text-white"
            >
              Правила этики <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </aside>
      </div>

      <NewInvestigationButton autoOpen={params.new === "1"} className="hidden" variant="subtle" />
    </div>
  );
}
