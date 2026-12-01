import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { getCurrentUser } from "./auth";
import type { RateLimitResult } from "./rate-limit";
import { hasWriteAccess } from "./subscription";
import type { PublicUser } from "./types";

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

export async function readJson(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(length) && length > 5_000_000) {
    throw new ApiError(413, "Слишком большой запрос");
  }
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "Некорректный JSON в запросе");
  }
}

export async function readValidated<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<T> {
  const raw = await readJson(request);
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

export function getClientIp(request: Request): string {
  // Заголовки X-Forwarded-For/X-Real-IP легко подделать, если приложение
  // не стоит за доверенным прокси. По умолчанию не доверяем им.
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
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  const cfConnectingIp = request.headers.get("cf-connecting-ip");
  if (cfConnectingIp) return cfConnectingIp.trim();
  return request.headers.get("x-real-ip") ?? "local";
}

export function sessionMeta(request: Request) {
  return {
    userAgent: request.headers.get("user-agent"),
    ip: getClientIp(request),
  };
}
