export type PlanId = "analyst";

/**
 * Исторические идентификаторы тарифов. В базе могли остаться подписки
 * «scout»/«team» с прошлой трёхтарифной сетки — показываем их как единый план.
 */
const LEGACY_PLAN_IDS = new Set(["analyst", "scout", "team"]);

export interface Plan {
  id: PlanId;
  name: string;
  eyebrow: string;
  description: string;
  monthlyPrice: number;
  features: string[];
  limits: {
    investigations: "unlimited";
    members: number;
    storage: string;
  };
}

/**
 * Единственный тариф. Цена указана в рублях за месяц.
 * Интерфейс, оплата и чеки берут значение отсюда.
 */
export const PLANS: Plan[] = [
  {
    id: "analyst",
    name: "Полный доступ",
    eyebrow: "Единый тариф",
    description:
      "Все возможности DrosGraph для ежедневной OSINT-практики — без уровней и доплат.",
    monthlyPrice: 300,
    features: [
      "Неограниченные исследования",
      "Неограниченные заметки, сущности и связи",
      "Граф связей, backlinks и поиск",
      "Фреймворк проверки гипотез",
      "Экспорт исследования (JSON)",
      "5 ГБ для рабочих материалов",
      "Одно рабочее место",
    ],
    limits: { investigations: "unlimited", members: 1, storage: "5 ГБ" },
  },
];

export const SINGLE_PLAN: Plan = PLANS[0];
export const SINGLE_PLAN_ID: PlanId = SINGLE_PLAN.id;

/**
 * Возвращает единый план для актуального или исторического идентификатора.
 * Неизвестные значения не превращаются в план молча.
 */
export function getPlan(id: string): Plan | undefined {
  return LEGACY_PLAN_IDS.has(id) ? SINGLE_PLAN : undefined;
}

export function normalizePlanId(id: string): PlanId | null {
  return LEGACY_PLAN_IDS.has(id) ? SINGLE_PLAN_ID : null;
}

const rubFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

export function formatRub(value: number): string {
  return rubFormatter.format(value);
}

export function planAmountKopecks(plan: Plan): number {
  return Math.round(plan.monthlyPrice * 100);
}

/** Стоимость подписки в формате ЮKassa: «300.00». */
export function formatAmount(value: number): string {
  return (value / 100).toFixed(2);
}
