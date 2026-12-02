import { isIP } from "node:net";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { getCurrentUser } from "./auth";
import type { RateLimitResult } from "./rate-limit";
import { hasWriteAccess } from "./subscription";
import type { PublicUser } from "./types";

const DEFAULT_BODY_BYTES = 256 * 1024;

export class ApiError extends Error {
  status: number;
  code?: string;
  retryAfterSeconds?: number;

  constructor(status: number, message: string, code?: string, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function jsonError(
  message: string,
  status = 400,
  code?: string,
  retryAfterSeconds?: number,
) {
  const headers: Record<string, string> = {};
  if (retryAfterSeconds && retryAfterSeconds > 0) {
    headers["Retry-After"] = String(Math.ceil(retryAfterSeconds));
  }
  return NextResponse.json({ error: message, code }, { status, headers });
}

export function handleRouteError(error: unknown) {
  if (error instanceof ApiError) {
    return jsonError(error.message, error.status, error.code, error.retryAfterSeconds);
  }
  console.error("[api]", error);
  return jsonError("Внутренняя ошибка. Попробуйте ещё раз.", 500);
}

export function rateLimitError(limit: RateLimitResult, message: string): ApiError {
  return new ApiError(429, message, "RATE_LIMITED", limit.retryAfterSeconds);
}

async function readBodyWithLimit(request: Request, maxBytes: number): Promise<string> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new ApiError(413, "Слишком большой запрос");
  }
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new ApiError(413, "Слишком большой запрос");
      }
      chunks.push(value);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // поток уже закрыт
    }
  }

  if (total === 0) return "";
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(merged);
}

export async function readJson(
  request: Request,
  maxBytes = DEFAULT_BODY_BYTES,
): Promise<unknown> {
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    throw new ApiError(500, "Некорректный лимит запроса");
  }
  const body = await readBodyWithLimit(request, maxBytes);
  if (!body) throw new ApiError(400, "Некорректный JSON в запросе");
  try {
    return JSON.parse(body);
  } catch {
    throw new ApiError(400, "Некорректный JSON в запросе");
  }
}

export async function readValidated<T>(
  request: Request,
  schema: ZodType<T>,
  maxBytes = DEFAULT_BODY_BYTES,
): Promise<T> {
  const raw = await readJson(request, maxBytes);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(
      422,
      parsed.error.issues[0]?.message ?? "Проверьте корректность данных",
      "VALIDATION",
    );
  }
  return parsed.data;
}

export function assertSameOrigin(request: Request): void {
  // Современные браузеры присылают Sec-Fetch-Site. Это дополнительная
  // защита от CSRF, даже если Origin отсутствует.
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw new ApiError(403, "Запрос отклонён: неверный источник");
  }
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("host");
  if (!host) return;
  try {
    if (new URL(origin).host !== host) {
      throw new ApiError(403, "Запрос отклонён: неверный источник");
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(403, "Запрос отклонён: неверный источник");
  }
}

export async function requireApiUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Требуется вход в аккаунт", "UNAUTHORIZED");
  return user;
}

export async function requireWriter(): Promise<PublicUser> {
  const user = await requireApiUser();
  if (!hasWriteAccess(user.id)) {
    throw new ApiError(
      402,
      "Пробный период завершён. Оформите подписку, чтобы продолжить редактирование.",
      "PAYWALL",
    );
  }
  return user;
}

let warnedAboutProxy = false;

function validIp(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) return null;
  return isIP(trimmed) ? trimmed : null;
}

export function getClientIp(request: Request): string {
  // Заголовкам X-Forwarded-For можно верить только за доверенным прокси.
  // TRUST_PROXY_HOPS задаёт, сколько прокси стоит перед приложением:
  // берём IP с конца цепочки, а не первый (его может подставить клиент).
  if (process.env.TRUST_PROXY !== "true") {
    if (process.env.NODE_ENV === "production" && !warnedAboutProxy) {
      warnedAboutProxy = true;
      console.warn(
        "[security] TRUST_PROXY не включён: все клиенты считаются одним IP, " +
          "rate limit общий. Включите TRUST_PROXY=true за nginx/Vercel/Cloudflare.",
      );
    }
    return "local";
  }

  if (process.env.TRUST_CLOUDFLARE === "true") {
    const cfIp = validIp(request.headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const chain = forwarded
      .split(",")
      .map((part) => validIp(part))
      .filter((part): part is string => Boolean(part));
    if (chain.length > 0) {
      const configuredHops = Number(process.env.TRUST_PROXY_HOPS ?? "1");
      const hops =
        Number.isFinite(configuredHops) && configuredHops >= 1
          ? Math.floor(configuredHops)
          : 1;
      return chain[Math.max(0, chain.length - hops)] ?? chain[chain.length - 1]!;
    }
  }

  const realIp = validIp(request.headers.get("x-real-ip"));
  if (realIp) return realIp;
  return "local";
}

export function sessionMeta(request: Request) {
  return {
    userAgent: request.headers.get("user-agent"),
    ip: getClientIp(request),
  };
}
