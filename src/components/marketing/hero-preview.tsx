import {
  AtSign,
  Building2,
  CheckCircle2,
  FileText,
  Globe2,
  LayoutGrid,
  Network,
  Radar,
  Search,
  Server,
  Sparkles,
  UserRound,
} from "lucide-react";
import { LogoMark } from "@/components/brand/logo";

const EDGES = [
  ["80", "170", "260", "160"],
  ["150", "90", "260", "160"],
  ["380", "85", "260", "160"],
  ["430", "190", "380", "85"],
  ["300", "270", "260", "160"],
  ["150", "240", "150", "90"],
  ["330", "240", "380", "85"],
  ["330", "240", "260", "160"],
  ["150", "240", "260", "160"],
  ["300", "270", "430", "190"],
];

const NODES = [
  { x: 260, y: 160, label: "Northwind Logistics", color: "#fbbf24", r: 10 },
  { x: 150, y: 90, label: "А. Воронов", color: "#f472b6", r: 8 },
  { x: 380, y: 85, label: "northwind.example", color: "#22d3ee", r: 8 },
  { x: 430, y: 190, label: "203.0.113.42", color: "#60a5fa", r: 6 },
  { x: 80, y: 170, label: "Реестр Кипра", color: "#a3e635", r: 6 },
  { x: 150, y: 240, label: "marina.k@…", color: "#a78bfa", r: 6 },
  { x: 300, y: 270, label: "Northwind Holding", color: "#fbbf24", r: 7 },
  { x: 330, y: 240, label: "@northwind_ops", color: "#fb923c", r: 6 },
];

export function HeroPreview() {
  return (
    <div className="relative mx-auto mt-16 w-full max-w-6xl px-1 sm:px-4">
      <div className="pointer-events-none absolute -inset-x-10 -top-16 bottom-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.18),transparent_65%)]" />

      <div className="hero-window relative overflow-hidden rounded-2xl">
        <div className="scanline" />
        <div className="flex h-9 items-center gap-2 border-b border-white/[0.07] bg-white/[0.025] px-3.5">
          <div className="flex gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#ff5f57]/70" />
            <span className="h-2 w-2 rounded-full bg-[#febc2e]/70" />
            <span className="h-2 w-2 rounded-full bg-[#28c840]/70" />
          </div>
          <div className="mx-auto hidden items-center gap-2 rounded-md border border-white/[0.06] bg-black/30 px-8 py-1 font-mono text-[10px] text-faint sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald/70" />
            app.drosgraph.local/investigations/meridian
          </div>
          <div className="ml-auto flex items-center gap-2 text-[10px] text-faint sm:ml-0">
            <span className="hidden sm:inline">только локальный контур</span>
            <span className="h-4 w-px bg-white/10" />
            <span className="h-4 w-4 rounded-full bg-gradient-to-br from-brand to-cyan/60" />
          </div>
        </div>

        <div className="grid sm:grid-cols-[176px_1fr] lg:grid-cols-[190px_1fr_198px]">
          <aside className="hidden border-r border-white/[0.06] bg-black/20 p-3 sm:block">
            <div className="flex items-center gap-2 px-1.5 py-1">
              <LogoMark className="h-6 w-6" />
              <span className="text-[10px] font-semibold tracking-[0.16em] text-ink/90">
                DrosGraph
              </span>
            </div>

            <div className="mt-5 space-y-0.5">
              {[
                { icon: LayoutGrid, label: "Обзор", active: false },
                { icon: Search, label: "Поиск", active: false },
                { icon: Radar, label: "Исследования", active: true },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[11px] ${
                    item.active
                      ? "bg-white/[0.06] text-ink"
                      : "text-muted"
                  }`}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </div>
              ))}
            </div>

            <p className="mt-5 px-2 text-[9px] font-medium uppercase tracking-[0.14em] text-faint">
              Проекты
            </p>
            <div className="mt-2 space-y-0.5">
              {[
                { label: "Операция «Меридиан»", color: "#a78bfa", active: true },
                { label: "Мониторинг бренда", color: "#22d3ee", active: false },
                { label: "Проверка поставщика", color: "#a3e635", active: false },
              ].map((project) => (
                <div
                  key={project.label}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[10px] ${
                    project.active ? "bg-white/[0.05] text-ink/90" : "text-muted"
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: project.color }}
                  />
                  <span className="truncate">{project.label}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-lg border border-white/[0.06] bg-white/[0.025] p-2.5">
              <div className="flex items-center gap-1.5 text-[9px] font-medium text-lime">
                <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-soft" />
                Пробный доступ · 7 дней
              </div>
              <p className="mt-1 text-[9px] leading-4 text-faint">
                Полный доступ к графу и фреймворку
              </p>
            </div>
          </aside>

          <div className="min-w-0 bg-[#0a0c12]/70">
            <div className="flex h-11 items-center justify-between border-b border-white/[0.06] px-4">
              <div className="flex min-w-0 items-center gap-2 text-[10px] text-faint">
                <span>Исследования</span>
                <span className="text-line">/</span>
                <span className="truncate text-ink/80">Операция «Меридиан»</span>
              </div>
              <div className="hidden items-center gap-2 sm:flex">
                <div className="flex h-5 items-center gap-1 rounded border border-white/[0.06] bg-black/20 px-2 text-[9px] text-faint">
                  <Search className="h-2.5 w-2.5" />
                  <span>Поиск</span>
                  <span className="font-mono text-[8px]">⌘K</span>
                </div>
                <span className="rounded-md bg-brand px-2 py-1 text-[9px] font-semibold text-[#0a0713]">
                  + Заметка
                </span>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15px] font-semibold tracking-tight text-ink">
                      Операция «Меридиан»
                    </h3>
                    <span className="rounded border border-amber/20 bg-amber/10 px-1.5 py-0.5 text-[8px] font-medium text-amber">
                      в работе
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-faint">
                    Проверка контрагента · обновлено сегодня
                  </p>
                </div>
                <div className="flex gap-1">
                  {["Обзор", "Заметки", "Сущности", "Граф"].map((tab) => (
                    <span
                      key={tab}
                      className={`rounded px-2 py-1 text-[9px] ${
                        tab === "Граф"
                          ? "bg-white/[0.07] text-ink"
                          : "text-faint"
                      }`}
                    >
                      {tab}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: "Заметки", value: "6" },
                  { label: "Сущности", value: "9" },
                  { label: "Связи", value: "7" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
                  >
                    <p className="text-[8px] uppercase tracking-wider text-faint">
                      {stat.label}
                    </p>
                    <p className="mt-0.5 font-mono text-sm text-ink">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="relative mt-3 overflow-hidden rounded-xl border border-white/[0.06] bg-[#080a10]">
                <div className="flex items-center justify-between border-b border-white/[0.05] px-3 py-2">
                  <span className="flex items-center gap-1.5 text-[9px] text-muted">
                    <Network className="h-3 w-3 text-brand" />
                    Карта связей
                  </span>
                  <div className="flex gap-1">
                    <span className="rounded border border-white/[0.06] px-1.5 py-0.5 text-[8px] text-faint">
                      все типы
                    </span>
                    <span className="rounded border border-white/[0.06] px-1.5 py-0.5 text-[8px] text-faint">
                      100%
                    </span>
                  </div>
                </div>

                <div className="grid-lines relative h-[280px] sm:h-[320px]">
                  <svg
                    viewBox="0 0 520 340"
                    className="absolute inset-0 h-full w-full"
                    role="img"
                    aria-label="Демонстрация графа связей"
                  >
                    <defs>
                      <radialGradient id="graphGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.14" />
                        <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <circle cx="260" cy="160" r="170" fill="url(#graphGlow)" />
                    {EDGES.map(([x1, y1, x2, y2], index) => (
                      <line
                        key={`${x1}-${y1}-${x2}-${y2}`}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={index % 3 === 0 ? "#a78bfa" : "#384158"}
                        strokeWidth={index % 3 === 0 ? "0.9" : "0.7"}
                        strokeOpacity={index % 3 === 0 ? "0.55" : "0.5"}
                        className={index % 2 === 0 ? "graph-edge" : ""}
                      />
                    ))}
                    {NODES.map((node) => (
                      <g key={node.label}>
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={node.r + 7}
                          fill={node.color}
                          opacity="0.08"
                        />
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={node.r}
                          fill="#0b0d14"
                          stroke={node.color}
                          strokeWidth="2"
                        />
                        <circle cx={node.x} cy={node.y} r="2.2" fill={node.color} />
                        <text
                          x={node.x}
                          y={node.y + node.r + 14}
                          textAnchor="middle"
                          fill="#9aa3b8"
                          fontSize="9"
                          fontFamily="var(--font-geist-mono), monospace"
                        >
                          {node.label}
                        </text>
                      </g>
                    ))}
                  </svg>

                  <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-lime/20 bg-[#0a0d13]/90 px-2 py-1 text-[8px] text-lime">
                    <span className="h-1 w-1 rounded-full bg-lime animate-pulse-soft" />
                    граф обновлён
                  </div>

                  <div className="absolute bottom-3 left-3 rounded-lg border border-white/[0.07] bg-[#0b0e15]/95 p-2 backdrop-blur">
                    <p className="flex items-center gap-1 text-[8px] text-faint">
                      <Sparkles className="h-2.5 w-2.5 text-brand" />
                      Связанные сущности
                    </p>
                    <p className="mt-1 font-mono text-[9px] text-ink">
                      12 сущностей и связей
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <aside className="hidden border-l border-white/[0.06] bg-black/15 p-3.5 lg:block">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-faint">
                Контекст
              </span>
              <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[8px] text-muted">
                активно
              </span>
            </div>

            <div className="mt-3 rounded-lg border border-white/[0.06] bg-white/[0.025] p-2.5">
              <div className="flex items-center gap-1.5">
                <UserRound className="h-3 w-3 text-[#f472b6]" />
                <p className="text-[10px] font-medium text-ink">Алексей Воронов</p>
              </div>
              <p className="mt-1.5 text-[9px] leading-4 text-faint">
                Директор · риск{" "}
                <span className="text-rose">высокий</span>
              </p>
              <div className="mt-2 flex gap-1">
                <span className="rounded border border-white/[0.06] px-1 py-0.5 text-[8px] text-faint">
                  не проверено
                </span>
                <span className="rounded border border-white/[0.06] px-1 py-0.5 text-[8px] text-faint">
                  персона
                </span>
              </div>
            </div>

            <p className="mt-4 text-[9px] font-medium uppercase tracking-[0.12em] text-faint">
              Связи
            </p>
            <div className="mt-2 space-y-2">
              {[
                { icon: Building2, label: "Northwind", sub: "директор", color: "#fbbf24" },
                { icon: AtSign, label: "@northwind_ops", sub: "публичный канал", color: "#fb923c" },
                { icon: Globe2, label: "Домен", sub: "принадлежит", color: "#22d3ee" },
                { icon: Server, label: "203.0.113.42", sub: "A-запись", color: "#60a5fa" },
              ].map((rel) => (
                <div key={rel.label} className="flex items-center gap-2">
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.06] bg-white/[0.02]"
                    style={{ color: rel.color }}
                  >
                    <rel.icon className="h-3 w-3" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[9px] text-ink/90">{rel.label}</p>
                    <p className="text-[8px] text-faint">{rel.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-white/[0.06] pt-3">
              <div className="flex items-center gap-1.5 text-[9px] text-emerald">
                <CheckCircle2 className="h-3 w-3" />
                Источник подтверждён
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[9px] text-muted">
                <FileText className="h-3 w-3 text-faint" />
                6 заметок · 9 сущностей
              </div>
            </div>
          </aside>
        </div>
      </div>

      <div className="absolute -left-3 top-24 z-10 hidden animate-float rounded-xl border border-white/[0.08] bg-[#0d1018]/95 p-3 shadow-2xl backdrop-blur-md xl:block">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-lime/10 text-lime">
            <CheckCircle2 className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[10px] font-medium text-ink">Источник проверен</p>
            <p className="text-[8px] text-faint">открытый источник · 12.04.2021</p>
          </div>
        </div>
      </div>

      <div className="absolute -right-4 bottom-16 z-10 hidden animate-float rounded-xl border border-white/[0.08] bg-[#0d1018]/95 p-3 shadow-2xl backdrop-blur-md [animation-delay:1.2s] xl:block">
        <p className="flex items-center gap-1.5 text-[9px] text-faint">
          <Radar className="h-3 w-3 text-cyan" />
          Новая сущность
        </p>
        <p className="mt-1 font-mono text-[10px] text-cyan">nordwind-logistics.example</p>
        <p className="mt-1 text-[8px] text-rose">lookalike · высокий риск</p>
      </div>
    </div>
  );
}
