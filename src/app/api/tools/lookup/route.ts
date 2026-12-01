import { NextResponse } from "next/server";
import {
  ApiError,
  handleRouteError,
  rateLimitError,
  requireApiUser,
} from "@/lib/http";
import type {
  DnsRecordType,
  LookupEvent,
  LookupKind,
  LookupRecord,
  LookupResult,
} from "@/lib/lookup-types";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const DOMAIN_RE =
  /^(?=.{3,253}$)(?!-)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const RECORD_TYPES: DnsRecordType[] = ["A", "AAAA", "MX", "TXT", "NS", "CNAME", "SOA"];

interface RdapEntity {
  handle?: string;
  roles?: string[];
  vcardArray?: unknown[];
}

interface RdapResponse {
  objectClassName?: string;
  ldhName?: string;
  handle?: string;
  name?: string;
  startAddress?: string;
  endAddress?: string;
  country?: string;
  ipVersion?: string;
  type?: string;
  status?: string[];
  events?: Array<{ eventAction?: string; eventDate?: string }>;
  nameservers?: Array<{ ldhName?: string }>;
  entities?: RdapEntity[];
}

interface DnsAnswer {
  name?: string;
  type?: number;
  TTL?: number;
  data?: string;
}

interface DnsResponse {
  Status?: number;
  Answer?: DnsAnswer[];
  Authority?: DnsAnswer[];
}

function normalizeHost(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "");
}

function isValidIpv4(value: string): boolean {
  if (!IPV4_RE.test(value)) return false;
  return value.split(".").every((part) => {
    const number = Number(part);
    return Number.isInteger(number) && number >= 0 && number <= 255;
  });
}

function vcardName(entity: RdapEntity): string | undefined {
  const vcard = entity.vcardArray;
  if (!Array.isArray(vcard) || !Array.isArray(vcard[1])) return undefined;
  for (const item of vcard[1]) {
    if (Array.isArray(item) && item[0] === "fn" && typeof item[3] === "string") {
      return item[3];
    }
  }
  return entity.handle;
}

function mapEvents(response: RdapResponse): LookupEvent[] {
  if (!Array.isArray(response.events)) return [];
  return response.events
    .filter((event) => event.eventAction && event.eventDate)
    .map((event) => ({
      action: String(event.eventAction),
      date: String(event.eventDate),
    }));
}

function registrarName(response: RdapResponse): string | undefined {
  if (!Array.isArray(response.entities)) return undefined;
  const registrar = response.entities.find((entity) =>
    entity.roles?.includes("registrar"),
  );
  return registrar ? vcardName(registrar) : undefined;
}

async function fetchJson(url: string, accept: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: accept,
        "User-Agent": "DrosGraph-OSINT/0.1 (local research workspace)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(9000),
    });
  } catch {
    throw new ApiError(504, "Источник не ответил вовремя. Попробуйте ещё раз.");
  }

  if (response.status === 404) {
    throw new ApiError(404, "Объект не найден в публичном реестре RDAP");
  }
  if (!response.ok) {
    throw new ApiError(
      502,
      `Источник вернул ошибку ${response.status}. Попробуйте позже.`,
    );
  }

  try {
    return await response.json();
  } catch {
    throw new ApiError(502, "Источник вернул некорректный ответ");
  }
}

async function lookupDns(host: string, recordType: DnsRecordType): Promise<LookupResult> {
  const data = (await fetchJson(
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${recordType}`,
    "application/dns-json",
  )) as DnsResponse;

  const answers = Array.isArray(data.Answer) ? data.Answer : [];
  const records: LookupRecord[] = answers.map((answer) => ({
    type: recordType,
    value: String(answer.data ?? ""),
    ttl: answer.TTL,
  }));

  const statusText =
    data.Status === 0
      ? "Успешно"
      : data.Status === 3
        ? "NXDOMAIN — имя не существует"
        : `DNS-статус ${data.Status ?? "неизвестен"}`;

  return {
    kind: "dns",
    query: host,
    title: `DNS · ${host}`,
    source: "Cloudflare DNS-over-HTTPS",
    fetchedAt: new Date().toISOString(),
    summary: [
      { label: "Имя", value: host },
      { label: "Тип записи", value: recordType },
      { label: "Статус", value: statusText },
      { label: "Записей", value: String(records.length) },
    ],
    records,
    events: [],
    statuses: data.Status === 0 ? ["NOERROR"] : [`STATUS_${data.Status ?? "?"}`],
    raw: data,
  };
}

async function lookupRdap(host: string, kind: "domain" | "ip"): Promise<LookupResult> {
  const data = (await fetchJson(
    `https://rdap.org/${kind}/${encodeURIComponent(host)}`,
    "application/rdap+json",
  )) as RdapResponse;

  const title =
    kind === "domain"
      ? data.ldhName ?? host
      : data.name ?? data.handle ?? host;

  const summary: Array<{ label: string; value: string }> = [
    { label: kind === "domain" ? "Домен" : "IP-адрес", value: host },
  ];
  if (kind === "domain") {
    const registrar = registrarName(data);
    if (registrar) summary.push({ label: "Регистратор", value: registrar });
    const nameservers = (data.nameservers ?? [])
      .map((server) => server.ldhName)
      .filter(Boolean)
      .join(", ");
    if (nameservers) summary.push({ label: "NS", value: nameservers });
  } else {
    if (data.name) summary.push({ label: "Сеть", value: data.name });
    if (data.startAddress && data.endAddress) {
      summary.push({ label: "Диапазон", value: `${data.startAddress} — ${data.endAddress}` });
    }
    if (data.country) summary.push({ label: "Страна", value: data.country });
    if (data.type) summary.push({ label: "Тип", value: data.type });
  }
  summary.push({ label: "RDAP-идентификатор", value: data.handle ?? "—" });

  const events = mapEvents(data);
  const records: LookupRecord[] = (data.nameservers ?? [])
    .map((server) => server.ldhName)
    .filter((value): value is string => Boolean(value))
    .map((value) => ({ type: "NS", value }));

  return {
    kind,
    query: host,
    title:
      kind === "domain" ? `WHOIS / RDAP · ${title}` : `RDAP · ${title}`,
    source: "rdap.org",
    fetchedAt: new Date().toISOString(),
    summary,
    records,
    events,
    statuses: Array.isArray(data.status) ? data.status.map(String) : [],
    raw: data,
  };
}

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const limit = checkRateLimit(`lookup:${user.id}`, 40, 60 * 1000);
    if (!limit.allowed) {
      throw rateLimitError(limit, `Слишком много запросов. Подождите ${limit.retryAfterSeconds} с.`);
    }

    const url = new URL(request.url);
    const rawQuery = url.searchParams.get("query") ?? "";
    const rawType = url.searchParams.get("type") ?? "dns";
    const rawRecordType = (url.searchParams.get("recordType") ?? "A").toUpperCase();
    const host = normalizeHost(rawQuery);

    if (!host) throw new ApiError(422, "Укажите домен или IP-адрес");

    let kind: LookupKind;
    if (rawType === "dns") {
      if (!DOMAIN_RE.test(host)) throw new ApiError(422, "Некорректное доменное имя");
      if (!RECORD_TYPES.includes(rawRecordType as DnsRecordType)) {
        throw new ApiError(422, "Неподдерживаемый тип DNS-записи");
      }
      const result = await lookupDns(host, rawRecordType as DnsRecordType);
      return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
    }

    if (rawType === "domain") {
      if (!DOMAIN_RE.test(host)) throw new ApiError(422, "Некорректное доменное имя");
      kind = "domain";
      const result = await lookupRdap(host, kind);
      return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
    }

    if (rawType === "ip") {
      if (!isValidIpv4(host)) {
        throw new ApiError(422, "Пока поддерживаются только корректные IPv4-адреса");
      }
      kind = "ip";
      const result = await lookupRdap(host, kind);
      return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
    }

    throw new ApiError(422, "Неизвестный тип проверки");
  } catch (error) {
    return handleRouteError(error);
  }
}
