export type PlanId = "scout" | "analyst" | "team";
export type BillingInterval = "month" | "year";

export interface Plan {
  id: PlanId;
  name: string;
  eyebrow: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  highlight?: boolean;
  features: string[];
  limits: {
    investigations: number | "unlimited";
    members: number;
    storage: string;
  };
}

/**
 * Тарифы. Названия и цены задаются здесь — интерфейс и оплата подхватят автоматически.
 * Цены указаны в рублях. Годовая цена = 10 месяцев (2 месяца бесплатно).
 */
export const PLANS: Plan[] = [
  {
    id: "scout",
    name: "Скаут",
    eyebrow: "Для первых шагов",
    description: "Личное пространство для небольших проверок и обучения.",
    monthlyPrice: 690,
    yearlyPrice: 6900,
    features: [
      "Неограниченные заметки и wiki-ссылки",
      "До 3 исследований",
      "100 сущностей в каждом исследовании",
      "Граф связей и backlinks",
      "Поиск по рабочим данным",
      "Базовые DNS / RDAP-проверки",
    ],
    limits: { investigations: 3, members: 1, storage: "500 МБ" },
  },
  {
    id: "analyst",
    name: "Аналитик",
    eyebrow: "Основной",
    description: "Полный рабочий контур для ежедневной OSINT-практики.",
    monthlyPrice: 1990,
    yearlyPrice: 19900,
    highlight: true,
    features: [
      "Всё из «Скаута»",
      "Неограниченные исследования",
      "Неограниченные сущности и связи",
      "Извлечение индикаторов (IOC) из заметок",
      "Типы связей и уровни уверенности",
      "Расширенные DNS / RDAP-отчёты",
      "Экспорт исследования (JSON)",
    ],
    limits: { investigations: "unlimited", members: 1, storage: "5 ГБ" },
  },
  {
    id: "team",
    name: "Команда",
    eyebrow: "Для резидентуры",
    description: "Совместная работа, роли и общая картина по проекту.",
    monthlyPrice: 5990,
    yearlyPrice: 59900,
    features: [
      "Всё из «Аналитика»",
      "До 10 участников",
      "Общие исследования и комментарии",
      "Роли: владелец / аналитик / читатель",
      "Журнал действий команды",
      "Приоритетная поддержка",
      "Доступ к desktop-версии первым",
    ],
    limits: { investigations: "unlimited", members: 10, storage: "25 ГБ" },
  },
];

export function getPlan(id: string): Plan | undefined {
  return PLANS.find((plan) => plan.id === id);
}

export function planPrice(plan: Plan, interval: BillingInterval): number {
  return interval === "year" ? plan.yearlyPrice : plan.monthlyPrice;
}

const rubFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

export function formatRub(value: number): string {
  return rubFormatter.format(value);
}

export function formatPlanPrice(plan: Plan, interval: BillingInterval): string {
  return formatRub(planPrice(plan, interval));
}

/** Сколько дней добавляет демо-оплата за выбранный период. */
export function periodDays(interval: BillingInterval): number {
  return interval === "year" ? 365 : 30;
}

export const PLAN_LABEL: Record<PlanId, string> = {
  scout: "Скаут",
  analyst: "Аналитик",
  team: "Команда",
};
