import type {
  EntityRisk,
  EntityStatus,
  EntityType,
  RelationConfidence,
} from "./types";

export const ENTITY_META: Record<
  EntityType,
  { label: string; plural: string; color: string; hint: string }
> = {
  person: {
    label: "Персона",
    plural: "Персоны",
    color: "#f472b6",
    hint: "ФИО, псевдонимы, должности",
  },
  organization: {
    label: "Организация",
    plural: "Организации",
    color: "#fbbf24",
    hint: "Компании, НКО, структуры",
  },
  domain: {
    label: "Домен",
    plural: "Домены",
    color: "#22d3ee",
    hint: "Сайты, поддомены, lookalike",
  },
  ip: {
    label: "IP-адрес",
    plural: "IP-адреса",
    color: "#60a5fa",
    hint: "IPv4 / IPv6, инфраструктура",
  },
  email: {
    label: "Email",
    plural: "Email",
    color: "#a78bfa",
    hint: "Почтовые адреса и рассылки",
  },
  phone: {
    label: "Телефон",
    plural: "Телефоны",
    color: "#34d399",
    hint: "Номера и мессенджеры",
  },
  username: {
    label: "Никнейм",
    plural: "Никнеймы",
    color: "#fb923c",
    hint: "Соцсети, форумы, Telegram",
  },
  wallet: {
    label: "Кошелёк",
    plural: "Кошельки",
    color: "#e879f9",
    hint: "Публичные адреса и транзакции",
  },
  hash: {
    label: "Хеш",
    plural: "Хеши",
    color: "#c084fc",
    hint: "MD5, SHA-1, SHA-256 файлов",
  },
  location: {
    label: "Локация",
    plural: "Локации",
    color: "#4ade80",
    hint: "Города, адреса, регионы",
  },
  document: {
    label: "Документ",
    plural: "Документы",
    color: "#94a3b8",
    hint: "Реестры, PDF, публикации",
  },
  event: {
    label: "Событие",
    plural: "События",
    color: "#f87171",
    hint: "Даты, встречи, инциденты",
  },
  source: {
    label: "Источник",
    plural: "Источники",
    color: "#a3e635",
    hint: "Ссылки и первичные данные",
  },
};

export const STATUS_META: Record<EntityStatus, { label: string; color: string }> = {
  unverified: { label: "Не проверено", color: "#fbbf24" },
  confirmed: { label: "Подтверждено", color: "#34d399" },
  archived: { label: "В архиве", color: "#7c8798" },
};

export const RISK_META: Record<EntityRisk, { label: string; color: string }> = {
  low: { label: "Низкий", color: "#4ade80" },
  medium: { label: "Средний", color: "#fbbf24" },
  high: { label: "Высокий", color: "#f87171" },
};

export const CONFIDENCE_META: Record<
  RelationConfidence,
  { label: string; color: string }
> = {
  low: { label: "Низкая", color: "#7c8798" },
  medium: { label: "Средняя", color: "#fbbf24" },
  high: { label: "Высокая", color: "#34d399" },
};

export const ENTITY_TYPES = Object.keys(ENTITY_META) as EntityType[];

export function entityTypeLabel(type: string): string {
  return ENTITY_META[type as EntityType]?.label ?? type;
}

export function entityTypeColor(type: string): string {
  return ENTITY_META[type as EntityType]?.color ?? "#94a3b8";
}
