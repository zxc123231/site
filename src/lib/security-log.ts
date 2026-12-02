import { createHash, randomUUID } from "node:crypto";
import { db } from "./db";
import { getClientIp } from "./http";
import { safeJsonParse } from "./utils";

export type SecurityEventType =
  | "register"
  | "email_verified"
  | "verification_resent"
  | "login_success"
  | "login_failed"
  | "logout"
  | "password_changed"
  | "password_reset_requested"
  | "password_reset"
  | "session_revoked"
  | "sessions_revoked"
  | "payment_created"
  | "payment_succeeded"
  | "payment_canceled"
  | "payment_rejected";

export interface SecurityEvent {
  id: string;
  type: string;
  createdAt: string;
  meta: Record<string, unknown> | null;
}

/**
 * Журнал событий безопасности. IP хранится только как SHA-256,
 * User-Agent — для отображения устройства в настройках.
 */
export function logSecurityEvent(
  type: SecurityEventType,
  options: {
    userId?: string | null;
    request?: Request;
    meta?: Record<string, unknown>;
  } = {},
): void {
  try {
    const ip = options.request ? getClientIp(options.request) : null;
    const ipHash = ip ? createHash("sha256").update(ip).digest("hex") : null;
    const userAgent = options.request?.headers.get("user-agent")?.slice(0, 250) ?? null;
    db.prepare(
      `INSERT INTO security_events (id, user_id, type, ip_hash, user_agent, meta, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      randomUUID(),
      options.userId ?? null,
      type,
      ipHash,
      userAgent,
      options.meta ? JSON.stringify(options.meta) : null,
      new Date().toISOString(),
    );

    // Периодическая уборка старых событий, чтобы таблица не росла бесконечно.
    if (Math.random() < 0.02) {
      const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare("DELETE FROM security_events WHERE created_at < ?").run(cutoff);
    }
  } catch (error) {
    console.error("[security-log]", error);
  }
}

export function listSecurityEvents(userId: string, limit = 50): SecurityEvent[] {
  const rows = db
    .prepare(
      `SELECT id, type, meta, created_at
       FROM security_events WHERE user_id = ?
       ORDER BY created_at DESC LIMIT ?`,
    )
    .all(userId, limit) as Array<{
    id: string;
    type: string;
    meta: string | null;
    created_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    createdAt: row.created_at,
    meta: row.meta ? safeJsonParse<Record<string, unknown> | null>(row.meta, null) : null,
  }));
}
