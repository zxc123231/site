import { randomUUID } from "node:crypto";
import { db } from "./db";
import { normalizePlanId, SINGLE_PLAN_ID } from "./plans";
import type {
  AccessInfo,
  SubscriptionInfo,
  SubscriptionRecord,
} from "./types";

const DAY = 24 * 60 * 60 * 1000;

interface SubscriptionRow {
  id: string;
  user_id: string;
  plan_id: string;
  status: string;
  interval: string;
  provider: string;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: number;
  created_at: string;
  updated_at: string;
}

function mapSubscription(row: SubscriptionRow): SubscriptionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    planId: row.plan_id,
    status: row.status,
    interval: row.interval,
    provider: row.provider,
    currentPeriodStart: row.current_period_start,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getSubscriptionRecord(userId: string): SubscriptionRecord | null {
  const row = db
    .prepare(
      "SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
    )
    .get(userId) as SubscriptionRow | undefined;
  return row ? mapSubscription(row) : null;
}

export function getSubscriptionInfo(userId: string): SubscriptionInfo | null {
  const record = getSubscriptionRecord(userId);
  if (!record) return null;

  const end = new Date(record.currentPeriodEnd).getTime();
  const now = Date.now();
  let status = record.status as SubscriptionInfo["status"];

  if (!Number.isFinite(end) || end <= now) {
    status = "expired";
  } else if (record.status === "trialing") {
    status = "trialing";
  } else if (record.status === "active" || record.status === "canceled") {
    status = record.status as SubscriptionInfo["status"];
  } else {
    status = "expired";
  }

  return {
    planId: normalizePlanId(record.planId) ?? record.planId,
    status,
    interval: record.interval === "year" ? "year" : "month",
    provider: record.provider,
    currentPeriodEnd: record.currentPeriodEnd,
    cancelAtPeriodEnd: record.cancelAtPeriodEnd,
    trialEndsAt: record.status === "trialing" ? record.currentPeriodEnd : null,
  };
}

export function getAccessInfo(userId: string): AccessInfo {
  const subscription = getSubscriptionInfo(userId);
  if (!subscription) {
    return { subscription: null, hasAccess: false, isTrialing: false, daysLeft: null };
  }

  const end = new Date(subscription.currentPeriodEnd).getTime();
  const daysLeft = Math.max(0, Math.ceil((end - Date.now()) / DAY));
  const hasAccess =
    (subscription.status === "active" ||
      subscription.status === "trialing" ||
      subscription.status === "canceled") &&
    end > Date.now();

  return {
    subscription,
    hasAccess,
    isTrialing: subscription.status === "trialing",
    daysLeft: hasAccess ? daysLeft : 0,
  };
}

export function hasWriteAccess(userId: string): boolean {
  return getAccessInfo(userId).hasAccess;
}

export function createTrialSubscription(userId: string): void {
  const now = new Date();
  const trialDays = Number(process.env.TRIAL_DAYS ?? 7);
  const end = new Date(now.getTime() + trialDays * DAY);
  db.prepare(
    `INSERT INTO subscriptions
      (id, user_id, plan_id, status, interval, provider, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
     VALUES (?, ?, ?, 'trialing', 'month', 'trial', ?, ?, 0, ?, ?)`,
  ).run(
    randomUUID(),
    userId,
    SINGLE_PLAN_ID,
    now.toISOString(),
    end.toISOString(),
    now.toISOString(),
    now.toISOString(),
  );
}

/**
 * Активирует оплаченную подписку. Если у пользователя ещё идёт пробный
 * период или уже оплаченный период, новый срок добавляется после него.
 */
export function activateSubscription(
  userId: string,
  planId: string,
  interval: "month" | "year",
  provider: string,
): SubscriptionRecord {
  const normalizedPlan = normalizePlanId(planId) ?? SINGLE_PLAN_ID;
  const now = new Date();
  const existing = getSubscriptionRecord(userId);
  let startMs = now.getTime();

  if (existing) {
    const currentEnd = new Date(existing.currentPeriodEnd).getTime();
    if (Number.isFinite(currentEnd) && currentEnd > startMs) {
      startMs = currentEnd;
    }
  }

  const start = new Date(startMs);
  const end = new Date(startMs + (interval === "year" ? 365 : 30) * DAY);

  if (existing) {
    db.prepare(
      `UPDATE subscriptions
       SET plan_id = ?, status = 'active', interval = ?, provider = ?,
           current_period_start = ?, current_period_end = ?, cancel_at_period_end = 0, updated_at = ?
       WHERE id = ?`,
    ).run(
      normalizedPlan,
      interval,
      provider,
      start.toISOString(),
      end.toISOString(),
      now.toISOString(),
      existing.id,
    );
    return mapSubscription(
      db.prepare("SELECT * FROM subscriptions WHERE id = ?").get(existing.id) as unknown as SubscriptionRow,
    );
  }

  const id = randomUUID();
  db.prepare(
    `INSERT INTO subscriptions
      (id, user_id, plan_id, status, interval, provider, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
     VALUES (?, ?, ?, 'active', ?, ?, ?, ?, 0, ?, ?)`,
  ).run(
    id,
    userId,
    normalizedPlan,
    interval,
    provider,
    start.toISOString(),
    end.toISOString(),
    now.toISOString(),
    now.toISOString(),
  );

  return mapSubscription(
    db.prepare("SELECT * FROM subscriptions WHERE id = ?").get(id) as unknown as SubscriptionRow,
  );
}

export function activateMockSubscription(
  userId: string,
  planId: string,
  interval: "month" | "year",
): SubscriptionRecord {
  return activateSubscription(userId, planId, interval, "mock");
}

export function setSubscriptionCancellation(userId: string, cancel: boolean): void {
  const existing = getSubscriptionRecord(userId);
  if (!existing) return;
  db.prepare(
    "UPDATE subscriptions SET cancel_at_period_end = ?, updated_at = ? WHERE id = ?",
  ).run(cancel ? 1 : 0, new Date().toISOString(), existing.id);
}
