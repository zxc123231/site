export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function pluralize(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function sanitizeFileName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-zа-яё0-9-_ ]/giu, "")
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

export const WIKI_LINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g;

export function extractWikiLinks(content: string): string[] {
  const links = new Set<string>();
  for (const match of content.matchAll(WIKI_LINK_RE)) {
    const target = match[1]?.trim();
    if (target) links.add(target);
  }
  return [...links];
}

export function extractTags(content: string): string[] {
  const tags = new Set<string>();
  for (const match of content.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]{2,40})/gu)) {
    if (match[1]) tags.add(match[1].toLowerCase());
  }
  return [...tags];
}

export type IocType = "domain" | "ip" | "email" | "wallet" | "hash";

export interface Ioc {
  type: IocType;
  value: string;
}

const IPV4_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,24}\b/gi;
const DOMAIN_RE = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,24})\b/gi;
const BTC_RE = /\b(?:bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/g;
const ETH_RE = /\b0x[a-fA-F0-9]{40}\b/g;
const HASH_RE = /\b(?:[a-fA-F0-9]{32}|[a-fA-F0-9]{40}|[a-fA-F0-9]{64})\b/g;

function isValidIpv4(value: string): boolean {
  return value.split(".").every((part) => {
    const num = Number(part);
    return Number.isInteger(num) && num >= 0 && num <= 255;
  });
}

function isLikelyDomain(value: string): boolean {
  const lower = value.toLowerCase();
  if (lower.endsWith(".local") || lower.endsWith(".test")) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(lower)) return false;
  return lower.includes(".");
}

/**
 * Извлекает публичные индикаторы из текста заметки.
 * Ничего не отправляет на сервер — работает локально в браузере.
 */
export function extractIocs(content: string): Ioc[] {
  const found = new Map<string, Ioc>();
  const add = (type: IocType, raw: string) => {
    let value = raw.replace(/[.,;:!?]+$/, "");
    if (type === "email" || type === "domain") value = value.toLowerCase();
    if (!value) return;
    const key = `${type}:${value.toLowerCase()}`;
    if (!found.has(key)) found.set(key, { type, value });
  };

  for (const match of content.matchAll(EMAIL_RE)) add("email", match[0]);
  for (const match of content.matchAll(IPV4_RE)) {
    if (isValidIpv4(match[0])) add("ip", match[0]);
  }
  for (const match of content.matchAll(DOMAIN_RE)) {
    if (!isLikelyDomain(match[0])) continue;
    if (found.has(`email:${match[0].toLowerCase()}`)) continue;
    add("domain", match[0]);
  }
  for (const match of content.matchAll(ETH_RE)) add("wallet", match[0]);
  for (const match of content.matchAll(BTC_RE)) add("wallet", match[0]);
  for (const match of content.matchAll(HASH_RE)) {
    // Хеши часто пересекаются с hex-адресами кошельков — не дублируем.
    add("hash", match[0]);
  }

  return [...found.values()].filter((ioc) => {
    if (ioc.type !== "hash") return true;
    return ![...found.values()].some(
      (other) => other.type === "wallet" && other.value.toLowerCase() === ioc.value.toLowerCase(),
    );
  });
}

export function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max).trimEnd()}…`;
}

export function safeJsonParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/**
 * Безопасный внутренний путь для редиректа после входа/регистрации.
 * Отсекает open redirect: `//evil.com`, `/\evil.com`, `%2f%2f`, управляющие символы.
 */
export function safeInternalPath(
  value: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return fallback;
  const path = value.split(/[?#]/, 1)[0] ?? "";
  if (/%2f|%5c/i.test(path)) return fallback;
  try {
    const url = new URL(value, "https://drosgraph.invalid");
    if (url.origin !== "https://drosgraph.invalid") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

/** Внешняя ссылка: разрешаем только http/https, иначе null. */
export function safeExternalUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(fromIso).getTime();
  const to = new Date(toIso).getTime();
  return Math.ceil((to - from) / (24 * 60 * 60 * 1000));
}
