import { randomUUID } from "node:crypto";
import { db } from "./db";
import { formatAmount, planAmountKopecks, SINGLE_PLAN } from "./plans";
import { logSecurityEvent } from "./security-log";
import { activateSubscription } from "./subscription";

const API_BASE = "https://api.yookassa.ru/v3";
const REQUEST_TIMEOUT_MS = 15_000;

export type PaymentsMode = "mock" | "yookassa" | "unsupported";
export type PaymentStatus = "pending" | "succeeded" | "canceled" | "failed";

export interface PaymentRecord {
  id: string;
  userId: string;
  planId: string;
  interval: "month" | "year";
  provider: string;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  confirmationUrl: string | null;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
}

interface PaymentRow {
  id: string;
  user_id: string;
  plan_id: string;
  interval: string;
  provider: string;
  provider_payment_id: string | null;
  amount: number;
  currency: string;
  status: string;
  confirmation_url: string | null;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
}

interface YooAmount {
  value: string;
  currency: string;
}

interface YooPayment {
  id: string;
  status: "pending" | "waiting_for_capture" | "succeeded" | "canceled";
  paid?: boolean;
  amount?: YooAmount;
  confirmation?: {
    type?: string;
    confirmation_url?: string;
  };
  metadata?: Record<string, unknown>;
}

/** Ошибка платёжного контура с безопасным текстом для пользователя. */
export class PaymentError extends Error {
  code: string;
  status: number;

  constructor(message: string, code: string, status = 400) {
    super(message);
    this.name = "PaymentError";
    this.code = code;
    this.status = status;
  }
}

export function paymentsMode(): PaymentsMode {
  const configured = process.env.PAYMENTS_MODE?.trim().toLowerCase();
  if (!configured) {
    return process.env.NODE_ENV === "production" ? "yookassa" : "mock";
  }
  if (configured === "mock" || configured === "yookassa") return configured;
  return "unsupported";
}

/**
 * Демо-оплата не должна включать бесплатный доступ на публичном стенде.
 * В production разрешаем её только явным флагом.
 */
export function mockPaymentsAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_MOCK_PAYMENTS === "true";
}

/**
 * Публичный адрес приложения для return_url. В production принимаем только
 * https; localhost и .local оставляем для локальной разработки.
 */
export function publicAppUrl(): string | null {
  const raw = process.env.APP_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    if (process.env.NODE_ENV === "production" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function mapPayment(row: PaymentRow): PaymentRecord {
  return {
    id: row.id,
    userId: row.user_id,
    planId: row.plan_id,
    interval: row.interval === "year" ? "year" : "month",
    provider: row.provider,
    providerPaymentId: row.provider_payment_id,
    amount: Number(row.amount),
    currency: row.currency,
    status: (["pending", "succeeded", "canceled", "failed"] as const).includes(
      row.status as PaymentStatus,
    )
      ? (row.status as PaymentStatus)
      : "pending",
    confirmationUrl: row.confirmation_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    paidAt: row.paid_at,
  };
}

function getPaymentRow(id: string): PaymentRow | undefined {
  return db.prepare("SELECT * FROM payments WHERE id = ?").get(id) as PaymentRow | undefined;
}

export function getPaymentForUser(id: string, userId: string): PaymentRecord | null {
  const row = db
    .prepare("SELECT * FROM payments WHERE id = ? AND user_id = ?")
    .get(id, userId) as PaymentRow | undefined;
  return row ? mapPayment(row) : null;
}

function getPaymentByProviderId(providerPaymentId: string): PaymentRecord | null {
  const row = db
    .prepare("SELECT * FROM payments WHERE provider_payment_id = ?")
    .get(providerPaymentId) as PaymentRow | undefined;
  return row ? mapPayment(row) : null;
}

function createLocalPayment(userId: string, provider: string): PaymentRecord {
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO payments
      (id, user_id, plan_id, interval, provider, amount, currency, status, created_at, updated_at)
     VALUES (?, ?, ?, 'month', ?, ?, 'RUB', 'pending', ?, ?)`,
  ).run(id, userId, SINGLE_PLAN.id, provider, planAmountKopecks(SINGLE_PLAN), now, now);

  const row = getPaymentRow(id);
  if (!row) throw new Error("PAYMENT_ROW_NOT_CREATED");
  return mapPayment(row);
}

function attachProviderPayment(
  id: string,
  providerPaymentId: string,
  confirmationUrl: string,
): PaymentRecord {
  db.prepare(
    `UPDATE payments
     SET provider_payment_id = ?, confirmation_url = ?, updated_at = ?
     WHERE id = ?`,
  ).run(providerPaymentId, confirmationUrl, new Date().toISOString(), id);

  const row = getPaymentRow(id);
  if (!row) throw new Error("PAYMENT_ROW_NOT_FOUND");
  return mapPayment(row);
}

function markPaymentFailed(id: string): void {
  db.prepare(
    "UPDATE payments SET status = 'failed', updated_at = ? WHERE id = ? AND status = 'pending'",
  ).run(new Date().toISOString(), id);
}

function providerCredentials(): { shopId: string; secretKey: string } {
  const shopId = process.env.YOOKASSA_SHOP_ID?.trim();
  const secretKey = process.env.YOOKASSA_SECRET_KEY?.trim();
  if (!shopId || !secretKey) {
    throw new PaymentError(
      "Оплата временно недоступна: платёжный провайдер не настроен.",
      "PAYMENT_NOT_CONFIGURED",
      503,
    );
  }
  if (shopId.length < 3 || secretKey.length < 20) {
    throw new PaymentError(
      "Оплата временно недоступна: проверьте ключи платёжного провайдера.",
      "PAYMENT_NOT_CONFIGURED",
      503,
    );
  }
  return { shopId, secretKey };
}

async function yooRequest<T>(
  path: string,
  options: { method: "GET" | "POST"; body?: unknown; idempotenceKey?: string },
): Promise<T> {
  const { shopId, secretKey } = providerCredentials();
  const authorization = Buffer.from(`${shopId}:${secretKey}`, "utf8").toString("base64");

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method,
      headers: {
        Authorization: `Basic ${authorization}`,
        "Content-Type": "application/json",
        ...(options.idempotenceKey ? { "Idempotence-Key": options.idempotenceKey } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new PaymentError(
      "Платёжный сервис не отвечает. Повторите через минуту.",
      "PAYMENT_NETWORK",
      502,
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const providerCode =
      payload && typeof payload === "object" && "code" in payload
        ? String((payload as { code?: unknown }).code ?? "")
        : "";
    console.error(
      `[payments] yookassa ${options.method} ${path} -> ${response.status}${
        providerCode ? ` (${providerCode.slice(0, 80)})` : ""
      }`,
    );
    throw new PaymentError(
      "Платёжный сервис отклонил запрос. Попробуйте позже.",
      "PAYMENT_PROVIDER_ERROR",
      502,
    );
  }

  if (!payload || typeof payload !== "object") {
    throw new PaymentError(
      "Платёжный сервис вернул некорректный ответ. Попробуйте позже.",
      "PAYMENT_PROVIDER_RESPONSE",
      502,
    );
  }

  return payload as T;
}

async function createProviderPayment(
  payment: PaymentRecord,
  returnUrl: string,
): Promise<{ providerPaymentId: string; confirmationUrl: string }> {
  const remote = await yooRequest<YooPayment>("/payments", {
    method: "POST",
    idempotenceKey: payment.id,
    body: {
      amount: { value: formatAmount(payment.amount), currency: "RUB" },
      capture: true,
      confirmation: { type: "redirect", return_url: returnUrl },
      description: "DrosGraph — подписка на 30 дней",
      metadata: {
        paymentId: payment.id,
        userId: payment.userId,
        planId: payment.planId,
      },
    },
  });

  const providerPaymentId = typeof remote.id === "string" ? remote.id.trim() : "";
  const confirmationUrl = remote.confirmation?.confirmation_url?.trim() ?? "";
  if (!providerPaymentId || !/^[A-Za-z0-9_-]{1,100}$/.test(providerPaymentId)) {
    throw new PaymentError(
      "Платёжный сервис вернул некорректный идентификатор платежа.",
      "PAYMENT_PROVIDER_RESPONSE",
      502,
    );
  }
  if (!/^https:\/\//i.test(confirmationUrl)) {
    throw new PaymentError(
      "Платёжный сервис не выдал ссылку на оплату.",
      "PAYMENT_PROVIDER_RESPONSE",
      502,
    );
  }

  return { providerPaymentId, confirmationUrl };
}

export async function startYooKassaCheckout(
  userId: string,
  appBaseUrl: string,
): Promise<{ payment: PaymentRecord; confirmationUrl: string }> {
  const payment = createLocalPayment(userId, "yookassa");
  const returnUrl = `${appBaseUrl}/billing?payment=${encodeURIComponent(payment.id)}`;
  try {
    const provider = await createProviderPayment(payment, returnUrl);
    const updated = attachProviderPayment(
      payment.id,
      provider.providerPaymentId,
      provider.confirmationUrl,
    );
    logSecurityEvent("payment_created", {
      userId,
      meta: { paymentId: payment.id, amount: payment.amount, provider: "yookassa" },
    });
    return { payment: updated, confirmationUrl: provider.confirmationUrl };
  } catch (error) {
    if (error instanceof PaymentError && error.code === "PAYMENT_PROVIDER_ERROR") {
      markPaymentFailed(payment.id);
    }
    throw error;
  }
}

function toKopecks(value: string): number | null {
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(value)) return null;
  const [rubles, kopecks = ""] = value.split(".");
  return Number(rubles) * 100 + Number(kopecks.padEnd(2, "0"));
}

function applySucceededPayment(payment: PaymentRecord): boolean {
  const now = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = db
      .prepare(
        `UPDATE payments
         SET status = 'succeeded', paid_at = ?, updated_at = ?
         WHERE id = ? AND status != 'succeeded'`,
      )
      .run(now, now, payment.id);
    const changed = Number(result.changes ?? 0) > 0;
    if (changed) {
      activateSubscription(payment.userId, payment.planId, payment.interval, "yookassa");
    }
    db.exec("COMMIT");
    return changed;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/**
 * Перепроверяет платёж напрямую в ЮKassa. Телу вебхука не доверяем:
 * сумма, валюта, метаданные и статус берутся из API провайдера.
 */
export async function syncYooKassaPayment(payment: PaymentRecord): Promise<PaymentRecord> {
  if (payment.provider !== "yookassa") {
    throw new PaymentError("Платёж не относится к ЮKassa.", "PAYMENT_PROVIDER_MISMATCH", 400);
  }
  if (payment.status === "succeeded" || payment.status === "canceled") return payment;
  if (!payment.providerPaymentId) {
    throw new PaymentError("Платёж ещё не зарегистрирован в ЮKassa.", "PAYMENT_NOT_READY", 409);
  }

  const remote = await yooRequest<YooPayment>(
    `/payments/${encodeURIComponent(payment.providerPaymentId)}`,
    { method: "GET" },
  );

  if (remote.id !== payment.providerPaymentId) {
    throw new PaymentError("Идентификатор платежа не совпадает.", "PAYMENT_MISMATCH", 409);
  }

  const amount = remote.amount ? toKopecks(remote.amount.value) : null;
  const metadata = remote.metadata ?? {};
  const metadataOk =
    metadata.paymentId === payment.id &&
    metadata.userId === payment.userId &&
    metadata.planId === payment.planId;

  if (
    amount === null ||
    amount !== payment.amount ||
    remote.amount?.currency !== "RUB" ||
    !metadataOk
  ) {
    logSecurityEvent("payment_rejected", {
      userId: payment.userId,
      meta: {
        paymentId: payment.id,
        reason: amount !== payment.amount ? "amount" : "metadata",
      },
    });
    throw new PaymentError("Проверка платежа не пройдена.", "PAYMENT_MISMATCH", 409);
  }

  if (remote.status === "succeeded") {
    const changed = applySucceededPayment(payment);
    if (changed) {
      logSecurityEvent("payment_succeeded", {
        userId: payment.userId,
        meta: { paymentId: payment.id, amount: payment.amount },
      });
    }
  } else if (remote.status === "canceled") {
    db.prepare(
      "UPDATE payments SET status = 'canceled', updated_at = ? WHERE id = ? AND status = 'pending'",
    ).run(new Date().toISOString(), payment.id);
    logSecurityEvent("payment_canceled", {
      userId: payment.userId,
      meta: { paymentId: payment.id },
    });
  }

  const row = getPaymentRow(payment.id);
  if (!row) throw new Error("PAYMENT_ROW_NOT_FOUND");
  return mapPayment(row);
}

/** Ищет локальный платёж по id из уведомления провайдера. */
export function findPaymentByProviderId(providerPaymentId: string): PaymentRecord | null {
  return getPaymentByProviderId(providerPaymentId);
}
