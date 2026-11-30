import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  Check,
  CircleDot,
  Code2,
  Compass,
  ExternalLink,
  Eye,
  FileSearch,
  Fingerprint,
  Globe2,
  Layers3,
  LockKeyhole,
  Network,
  NotebookPen,
  Radar,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Waypoints,
} from "lucide-react";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { PricingCards } from "@/components/marketing/pricing-cards";
import { BRAND } from "@/lib/brand";

const SOURCE_CHIPS = [
  "DNS",
  "RDAP / WHOIS",
  "Открытый веб",
  "IOC",
  "Markdown",
  "Граф связей",
  "Telegram",
  "Реестры",
];

const FEATURES = [
  {
    icon: Network,
    title: "Граф, который собирается сам",
    text: "Связывайте заметки и сущности — DrosGraph строит карту связей и показывает скрытые пересечения.",
  },
  {
    icon: Boxes,
    title: "Сущности вместо хаоса",
    text: "Персоны, организации, домены, IP, email, кошельки и источники — с атрибутами, статусом и риском.",
  },
  {
    icon: NotebookPen,
    title: "Заметки как в Obsidian",
    text: "Markdown, wiki-ссылки, backlinks, теги и папки. Ваши знания остаются переносимыми.",
  },
  {
    icon: ScanSearch,
    title: "IOC из текста",
    text: "Нажмите одну кнопку — DrosGraph найдёт домены, IP, email, хеши и кошельки прямо в заметке.",
  },
  {
    icon: Globe2,
    title: "Проверка инфраструктуры",
    text: "DNS и RDAP/WHOIS по публичным реестрам прямо в рабочем пространстве, без переключения вкладок.",
  },
  {
    icon: ShieldCheck,
    title: "Этика по умолчанию",
    text: "Только открытые источники и законные методы. Правила использования встроены в продукт и процесс.",
  },
];

const STEPS = [
  {
    number: "01",
    icon: NotebookPen,
    title: "Соберите",
    text: "Заводите заметки под факты, гипотезы и источники. Фиксируйте дату среза.",
  },
  {
    number: "02",
    icon: Waypoints,
    title: "Свяжите",
    text: "Добавляйте сущности и связи. Смотрите, как разрозненные данные образуют структуру.",
  },
  {
    number: "03",
    icon: Radar,
    title: "Проверьте",
    text: "Уточняйте домены и IP через DNS и RDAP. Отделяйте подтверждённое от предположений.",
  },
  {
    number: "04",
    icon: FileSearch,
    title: "Зафиксируйте",
    text: "Собирайте бриф с ссылками на источники и уровнями уверенности. Без чёрных ящиков.",
  },
];

const ETHICS = [
  {
    title: "Только открытые источники",
    text: "Публичный веб, официальные реестры, собственные наблюдения. Никаких слитых баз.",
    icon: Globe2,
  },
  {
    title: "Закон и ToS",
    text: "Не обходим авторизацию, не нарушаем правила площадок, не выдаём себя за других.",
    icon: BadgeCheck,
  },
  {
    title: "Проверяемость",
    text: "Каждый значимый факт — с источником и датой среза. Гипотеза остаётся гипотезой.",
    icon: Fingerprint,
  },
  {
    title: "Минимизация",
    text: "Собираем только то, что нужно для задачи. Не публикуем персональные данные без основания.",
    icon: LockKeyhole,
  },
];

const FAQ = [
  {
    question: "Это просто копия Obsidian?",
    answer:
      "Мы используем знакомую механику заметок и связей, но строим рабочий контур под OSINT: сущности с атрибутами, уровни риска и уверенности, граф, извлечение IOC и проверка инфраструктуры. Obsidian остаётся отличным инструментом для знаний; DrosGraph — для исследований.",
  },
  {
    question: "Какие источники использует платформа?",
    answer:
      "На старте — публичные DNS (через DNS-over-HTTPS) и RDAP/WHOIS. Дальше добавим безопасные интеграции с открытыми реестрами и поисковыми источниками. Платформа не работает со слитыми базами, закрытыми каналами и методами социальной инженерии.",
  },
  {
    question: "Можно ли выгрузить свои данные?",
    answer:
      "Да. Заметки хранятся в Markdown-совместимом виде, а экспорт исследования в JSON уже в дорожной карте. Мы не хотим запирать ваши данные внутри продукта.",
  },
  {
    question: "Как обеспечивается приватность?",
    answer:
      "Данные аккаунта изолированы, сессии защищены httpOnly cookie, пароли хранятся как scrypt-хеши. При публичном деплое добавим шифрование инфраструктурного уровня и политику хранения. Сквозного шифрования на текущем этапе нет — мы не заявляем того, чего не делаем.",
  },
  {
    question: "Когда появится приложение для ПК?",
    answer:
      "Web-версия — первый этап. Следом — desktop-клиент с тем же рабочим пространством и локальным кэшем. Он появится после стабилизации ядра заметок, сущностей и графа.",
  },
  {
    question: "Как работает оплата?",
    answer:
      "Сейчас включён демо-режим: можно выбрать тариф и активировать подписку без списания денег. Подключение платёжного провайдера (ЮKassa / Stripe) — отдельный этап. Названия и цены тарифов задаются в конфигурации продукта.",
  },
];

function SectionHeading({
  kicker,
  title,
  text,
  align = "center",
}: {
  kicker: string;
  title: string;
  text?: string;
  align?: "center" | "left";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
        {kicker}
      </p>
      <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-ink sm:text-4xl">
        {title}
      </h2>
      {text && <p className="mt-4 text-[15px] leading-7 text-muted">{text}</p>}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="marketing-bg">
      <section className="relative px-5 pb-8 pt-20 sm:pt-24 lg:px-8 lg:pt-28">
        <div className="mx-auto max-w-4xl text-center">
          <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.035] py-1 pl-2 pr-3.5 text-[11px] text-muted backdrop-blur">
            <span className="flex h-5 items-center gap-1.5 rounded-full bg-brand/15 px-2 text-[10px] font-medium text-brand-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-soft" />
              бета
            </span>
            Рабочее пространство OSINT-аналитика
          </div>

          <h1 className="animate-fade-up mt-7 text-balance text-[44px] font-semibold leading-[1.02] tracking-[-0.055em] text-ink sm:text-6xl lg:text-[78px] [animation-delay:80ms]">
            Из открытых данных —{" "}
            <span className="text-gradient">целостная картина.</span>
          </h1>

          <p className="animate-fade-up mx-auto mt-6 max-w-2xl text-balance text-[15px] leading-7 text-muted sm:text-[17px] sm:leading-8 [animation-delay:140ms]">
            {BRAND.name} собирает заметки, сущности, связи и проверки в один рабочий
            контур. Меньше вкладок, больше выводов. Только публичные источники и
            законные методы.
          </p>

          <div className="animate-fade-up mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row [animation-delay:200ms]">
            <Link href="/register" className="btn btn-primary h-12 px-6 text-[15px]">
              Начать бесплатно
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/login" className="btn btn-ghost h-12 px-6 text-[15px]">
              <Eye className="h-4 w-4 text-brand" />
              Открыть демо
            </Link>
          </div>

          <div className="animate-fade-up mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-faint [animation-delay:260ms]">
            <span className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-emerald" /> 7 дней бесплатно
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-emerald" /> без карты
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-emerald" /> демо-данные внутри
            </span>
          </div>
        </div>

        <HeroPreview />

        <div className="mx-auto mt-12 max-w-5xl border-y border-white/[0.06] py-5">
          <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3">
            {SOURCE_CHIPS.map((chip) => (
              <span
                key={chip}
                className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-faint"
              >
                <span className="h-1 w-1 rounded-full bg-brand/60" />
                {chip}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="capabilities" className="scroll-mt-24 px-5 py-24 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            kicker="Не просто заметки"
            title="Пространство, где данные начинают говорить"
            text="Структура важнее количества. DrosGraph помогает превратить поток публичных данных в проверяемую картину."
          />

          <div className="mt-14 grid gap-4 lg:grid-cols-3">
            <div className="group relative overflow-hidden rounded-2xl border border-line bg-panel p-6 lg:col-span-2">
              <div className="absolute -right-24 -top-28 h-72 w-72 rounded-full bg-brand/[0.09] blur-3xl" />
              <div className="relative flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
                <div className="max-w-xs">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-brand">
                    <Network className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-ink">
                    Граф, который собирается сам
                  </h3>
                  <p className="mt-2 text-[13px] leading-6 text-muted">
                    Связывайте заметки и сущности. DrosGraph покажет, где пересекаются
                    инфраструктура, люди и организации — без ручной отрисовки.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {["Персоны", "Домены", "Холдинги", "Источники"].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-line bg-black/20 px-2 py-1 font-mono text-[9px] text-faint"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="relative h-[230px] min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-[#080a10] sm:max-w-[360px]">
                  <div className="grid-lines absolute inset-0 opacity-60" />
                  <svg viewBox="0 0 360 240" className="absolute inset-0 h-full w-full">
                    <g stroke="#384158" strokeWidth="0.8" opacity=".7">
                      <line x1="180" y1="120" x2="82" y2="64" />
                      <line x1="180" y1="120" x2="285" y2="58" />
                      <line x1="180" y1="120" x2="300" y2="166" />
                      <line x1="180" y1="120" x2="118" y2="186" />
                      <line x1="285" y1="58" x2="300" y2="166" />
                      <line x1="82" y1="64" x2="58" y2="150" />
                      <line x1="118" y1="186" x2="220" y2="205" />
                      <line x1="180" y1="120" x2="220" y2="205" />
                    </g>
                    <g stroke="#a78bfa" strokeWidth="1" opacity=".55" className="graph-edge">
                      <line x1="180" y1="120" x2="58" y2="150" />
                      <line x1="285" y1="58" x2="220" y2="205" />
                    </g>
                    {[
                      { x: 180, y: 120, color: "#a78bfa", r: 9, label: "цель" },
                      { x: 82, y: 64, color: "#f472b6", r: 6, label: "персона" },
                      { x: 285, y: 58, color: "#fbbf24", r: 6, label: "компания" },
                      { x: 300, y: 166, color: "#22d3ee", r: 5, label: "домен" },
                      { x: 118, y: 186, color: "#a3e635", r: 5, label: "источник" },
                      { x: 58, y: 150, color: "#fb923c", r: 4, label: "@user" },
                      { x: 220, y: 205, color: "#60a5fa", r: 4, label: "ip" },
                    ].map((node) => (
                      <g key={node.label}>
                        <circle cx={node.x} cy={node.y} r={node.r + 6} fill={node.color} opacity=".07" />
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={node.r}
                          fill="#0b0d14"
                          stroke={node.color}
                          strokeWidth="1.8"
                        />
                        <circle cx={node.x} cy={node.y} r="1.7" fill={node.color} />
                        <text
                          x={node.x}
                          y={node.y + node.r + 12}
                          textAnchor="middle"
                          fontSize="7.5"
                          fill="#778096"
                          fontFamily="var(--font-geist-mono), monospace"
                        >
                          {node.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                  <div className="absolute bottom-2 left-2 rounded border border-line bg-[#0b0e15]/90 px-2 py-1 font-mono text-[8px] text-faint">
                    7 узлов · 8 связей
                  </div>
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-line bg-panel p-6">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-cyan">
                <Layers3 className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-ink">
                Сущности, а не строки
              </h3>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                Каждый объект — с атрибутами, статусом проверки, уровнем риска и
                историей упоминаний.
              </p>
              <div className="mt-5 space-y-2">
                {[
                  { label: "Домен", value: "northwind.example", color: "#22d3ee" },
                  { label: "Персона", value: "А. Воронов", color: "#f472b6" },
                  { label: "Организация", value: "Northwind Ltd", color: "#fbbf24" },
                  { label: "IP-адрес", value: "203.0.113.42", color: "#60a5fa" },
                  { label: "Источник", value: "Реестр Кипра", color: "#a3e635" },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center gap-2.5 rounded-lg border border-line-soft bg-black/15 px-2.5 py-2"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="w-20 text-[9px] uppercase tracking-wider text-faint">
                      {row.label}
                    </span>
                    <span className="truncate font-mono text-[10px] text-ink/85">
                      {row.value}
                    </span>
                    <span className="ml-auto h-1 w-1 rounded-full bg-emerald/70" />
                  </div>
                ))}
              </div>
            </div>

            {FEATURES.slice(2).map((feature) => (
              <div
                key={feature.title}
                className="group relative overflow-hidden rounded-2xl border border-line bg-panel p-6 transition hover:border-[#2b3344] hover:bg-[#0e121a]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-brand">
                  <feature.icon className="h-4 w-4" />
                </div>
                <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-ink">
                  {feature.title}
                </h3>
                <p className="mt-2 text-[12.5px] leading-6 text-muted">{feature.text}</p>

                {feature.title === "Заметки как в Obsidian" && (
                  <div className="mt-5 rounded-lg border border-line bg-[#080a10] p-3 font-mono text-[9px] leading-5 text-faint">
                    <p className="text-brand-soft"># Брифинг по контрагенту</p>
                    <p className="mt-1 text-ink/70">Объект: Northwind Logistics</p>
                    <p>
                      Связь с{" "}
                      <span className="text-cyan underline decoration-dotted underline-offset-2">
                        [[Домен и инфраструктура]]
                      </span>
                    </p>
                    <p className="text-faint">
                      #проверка <span className="text-lime">#приоритет</span>
                    </p>
                  </div>
                )}

                {feature.title === "IOC из текста" && (
                  <div className="mt-5 rounded-lg border border-line bg-[#080a10] p-3 font-mono text-[9px] leading-5 text-faint">
                    <p className="text-faint/80">сканирование заметки…</p>
                    <p className="mt-1">
                      <span className="rounded bg-cyan/10 px-1 text-cyan">northwind.example</span>{" "}
                      <span className="rounded bg-blue-400/10 px-1 text-[#60a5fa]">203.0.113.42</span>
                    </p>
                    <p>
                      <span className="rounded bg-brand/10 px-1 text-brand-soft">
                        marina.k@northwind.example
                      </span>
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-lime">
                      <Sparkles className="h-2.5 w-2.5" /> 3 индикатора · добавить в граф
                    </p>
                  </div>
                )}

                {feature.title === "Проверка инфраструктуры" && (
                  <div className="mt-5 rounded-lg border border-line bg-[#080a10] p-3 font-mono text-[9px] leading-5 text-faint">
                    <p>
                      <span className="text-emerald">$</span> drosgraph rdap northwind.example
                    </p>
                    <p className="text-ink/70">регистратор: Namecheap</p>
                    <p className="text-ink/70">создан: 2021-04-12</p>
                    <p className="text-cyan">статус: clientTransferProhibited</p>
                  </div>
                )}

                {feature.title === "Этика по умолчанию" && (
                  <div className="mt-5 flex items-center gap-2 rounded-lg border border-emerald/15 bg-emerald/[0.04] px-3 py-2.5">
                    <ShieldCheck className="h-4 w-4 text-emerald" />
                    <p className="text-[10px] leading-4 text-emerald/90">
                      Только публичные источники. Без слитых баз и обхода доступа.
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-panel/50 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <Compass className="h-4 w-4 text-brand" />
              <p className="text-[13px] text-muted">
                Нужен полный контроль над данными?{" "}
                <span className="text-ink">Self-hosted контур — в дорожной карте.</span>
              </p>
            </div>
            <Link
              href="/#roadmap"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-soft transition hover:text-white"
            >
              Смотреть планы <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <section id="workflow" className="scroll-mt-24 border-y border-white/[0.06] bg-abyss/70 px-5 py-24 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            kicker="Рабочий процесс"
            title="От первого факта до готового брифа"
            text="Никакой магии. Повторяемый процесс, который можно защитить и объяснить."
          />

          <div className="relative mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="pointer-events-none absolute left-[12%] right-[12%] top-10 hidden border-t border-dashed border-line lg:block" />
            {STEPS.map((step) => (
              <div
                key={step.number}
                className="relative rounded-2xl border border-line bg-panel p-5 transition hover:border-brand/25"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-[#0a0c12] text-brand">
                    <step.icon className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[10px] text-faint">{step.number}</span>
                </div>
                <h3 className="mt-5 text-[15px] font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-[12px] leading-6 text-muted">{step.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
            <div className="overflow-hidden rounded-2xl border border-line bg-[#080a10]">
              <div className="flex items-center gap-2 border-b border-line px-4 py-3">
                <CircleDot className="h-3.5 w-3.5 text-lime" />
                <span className="font-mono text-[10px] text-faint">
                  исследование / меридиан / бриф.md
                </span>
                <span className="ml-auto rounded border border-emerald/20 bg-emerald/10 px-2 py-0.5 text-[9px] text-emerald">
                  черновик
                </span>
              </div>
              <div className="p-5">
                <h4 className="text-lg font-semibold tracking-tight text-ink">
                  Брифинг по контрагенту
                </h4>
                <div className="mt-4 grid gap-3 text-[12px] sm:grid-cols-2">
                  {[
                    ["Объект", "Northwind Logistics Ltd"],
                    ["Юрисдикция", "Кипр"],
                    ["Риск", "Средний"],
                    ["Уверенность", "Первичная"],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-line-soft bg-white/[0.02] px-3 py-2">
                      <p className="text-[9px] uppercase tracking-wider text-faint">{label}</p>
                      <p className="mt-0.5 text-ink/85">{value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-2 text-[12px] text-muted">
                  <p className="flex gap-2">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald" />
                    Домен и A-запись подтверждены публичным RDAP.
                  </p>
                  <p className="flex gap-2">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald" />
                    Публичные контакты совпадают с профилем директора.
                  </p>
                  <p className="flex gap-2">
                    <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-amber" />
                    Связь с холдингом — гипотеза, требует второго источника.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-brand/20 bg-gradient-to-br from-brand/[0.1] via-panel to-panel p-6">
              <div>
                <p className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand/10 px-2.5 py-1 text-[10px] font-medium text-brand-soft">
                  <Sparkles className="h-3 w-3" />
                  Не чёрный ящик
                </p>
                <h3 className="mt-4 text-xl font-semibold tracking-tight text-ink">
                  Выводы можно воспроизвести
                </h3>
                <p className="mt-3 text-[13px] leading-6 text-muted">
                  DrosGraph не «выдаёт вердикт». Он хранит структуру: факт, источник,
                  уверенность, связь. Аналитик остаётся автором вывода — и может его
                  защитить.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-2 text-[10px] text-faint">
                {["source", "date", "confidence", "review"].map((tag) => (
                  <span key={tag} className="rounded-md border border-line bg-black/20 px-2 py-1 font-mono">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="ethics" className="scroll-mt-24 px-5 py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald">
              Ответственная разведка
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-ink sm:text-4xl">
              OSINT — это дисциплина,{" "}
              <span className="text-muted">а не вседозволенность.</span>
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-7 text-muted">
              {BRAND.name} создаётся для специалистов, которые работают с публичными
              данными и отвечают за свои выводы. Мы встраиваем ограничения в продукт,
              а не прячем их в мелкий шрифт.
            </p>

            <div className="mt-6 rounded-xl border border-rose/15 bg-rose/[0.04] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-rose/90">
                Вне рамок продукта
              </p>
              <p className="mt-2 text-[12px] leading-6 text-muted">
                Доксинг, преследование, социальная инженерия, доступ к закрытым
                аккаунтам, слитые базы, обход авторизации и публикация персональных
                данных без законного основания.
              </p>
            </div>

            <Link
              href="/legal/ethics"
              className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-emerald transition hover:text-white"
            >
              Полные правила этики <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {ETHICS.map((principle) => (
              <div
                key={principle.title}
                className="rounded-2xl border border-line bg-panel p-5 transition hover:border-emerald/20"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald/15 bg-emerald/[0.05] text-emerald">
                  <principle.icon className="h-4 w-4" />
                </span>
                <h3 className="mt-4 text-[13px] font-semibold text-ink">{principle.title}</h3>
                <p className="mt-2 text-[11.5px] leading-5 text-muted">{principle.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="scroll-mt-24 border-y border-white/[0.06] bg-abyss/60 px-5 py-24 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            kicker="Тарифы"
            title="Прозрачная подписка без сюрпризов"
            text="Начните с бесплатного периода. Меняйте план и отменяйте в любой момент."
          />
          <div className="mt-12">
            <PricingCards />
          </div>
        </div>
      </section>

      <section id="roadmap" className="scroll-mt-24 px-5 py-24 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            kicker="Дорожная карта"
            title="Сначала web. Потом — desktop."
            text="Мы строим один рабочий контур на разных поверхностях. Без спешки и ложных обещаний."
          />

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              {
                status: "Сейчас",
                tone: "text-lime border-lime/25 bg-lime/[0.06]",
                title: "Web-воркспейс",
                text: "Заметки, сущности, граф, IOC, DNS/RDAP, аккаунты и подписка в демо-режиме.",
                icon: Globe2,
              },
              {
                status: "Следующий этап",
                tone: "text-brand-soft border-brand/25 bg-brand/[0.07]",
                title: "Desktop-приложение",
                text: "Тот же контур на ПК: быстрый доступ, локальный кэш, работа в привычном окне.",
                icon: Code2,
              },
              {
                status: "Далее",
                tone: "text-cyan border-cyan/20 bg-cyan/[0.05]",
                title: "Команды и интеграции",
                text: "Роли, совместные исследования, платёжный провайдер, экспорт и открытый API.",
                icon: Boxes,
              },
            ].map((item) => (
              <div key={item.title} className="relative rounded-2xl border border-line bg-panel p-6">
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${item.tone}`}
                  >
                    <item.icon className="h-3 w-3" />
                    {item.status}
                  </span>
                  <span className="font-mono text-[9px] text-faint">0{item === null ? 1 : ""}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold tracking-tight text-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-[12.5px] leading-6 text-muted">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 border-t border-white/[0.06] bg-abyss/50 px-5 py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
              Вопросы и ответы
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-ink">
              Частые вопросы
            </h2>
            <p className="mt-4 text-sm leading-6 text-muted">
              Не нашли ответ? Напишите на{" "}
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="text-brand-soft underline decoration-brand/30 underline-offset-4"
              >
                {BRAND.supportEmail}
              </a>
              .
            </p>
          </div>

          <div className="divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-panel/60">
            {FAQ.map((item) => (
              <details key={item.question} className="group px-5 py-4 open:bg-white/[0.015]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[13.5px] font-medium text-ink/90">
                  {item.question}
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line text-faint transition group-open:rotate-45 group-open:text-brand">
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-[12.5px] leading-6 text-muted">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden px-5 py-24 lg:px-8">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 h-[420px] -translate-y-1/2 bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.16),transparent_65%)]" />
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-brand/25 bg-brand/[0.08] text-brand">
            <Radar className="h-5 w-5" />
          </div>
          <h2 className="mt-6 text-balance text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-5xl">
            Соберите свою картину.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-7 text-muted">
            Семь дней полного доступа. Демо-расследование уже внутри — можно открыть и
            посмотреть, как всё устроено.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="btn btn-primary h-12 px-6 text-[15px]">
              Создать аккаунт
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/login" className="btn btn-ghost h-12 px-6 text-[15px]">
              Войти в демо
            </Link>
          </div>
          <p className="mt-5 text-[11px] text-faint">
            Регистрируясь, вы принимаете условия использования и правила этики.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 pb-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel/40 px-4 py-3 text-[10px] text-faint">
          <span className="flex items-center gap-2">
            <ExternalLink className="h-3 w-3" />
            Публичные источники · законные методы · проверяемость
          </span>
          <span className="font-mono">DrosGraph / ранний доступ</span>
        </div>
      </div>
    </div>
  );
}
