import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { DEMO_EMAIL } from "./seed";
import type { PublicUser } from "./types";

export const SESSION_COOKIE = "drosgraph_session";
const SESSION_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
const CODE_TTL_MIN = 15;

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  created_at: string;
  email_verified?: number;
  verification_code?: string | null;
  verification_expires?: string | null;
}

function mapUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
    emailVerified: Boolean(row.email_verified),
  };
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Фиктивный хеш нужен, чтобы проверка пароля для несуществующего email
// занимала столько же времени, сколько для существующего (защита от
// определения аккаунта по времени ответа).
const DUMMY_PASSWORD_HASH = hashPassword("drosgraph-timing-safe-dummy");

export function verifyLoginPassword(row: UserRow | null, password: string): boolean {
  return verifyPassword(password, row?.password_hash ?? DUMMY_PASSWORD_HASH);
}

export function deleteSessionsForUser(userId: string): void {
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

export function createSession(userId: string): { token: string; expiresAt: string } {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * DAY);
  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
  ).run(hashToken(token), userId, expiresAt.toISOString(), now.toISOString());
  return { token, expiresAt: expiresAt.toISOString() };
}

export function deleteSession(token: string): void {
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

export function sessionCookie(token: string, expiresAt: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  };
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = db
    .prepare(
      `SELECT u.id, u.email, u.password_hash, u.name, u.created_at, u.email_verified
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), new Date().toISOString()) as UserRow | undefined;

  return row ? mapUser(row) : null;
}

export async function requireUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export function findUserByEmail(email: string): UserRow | null {
  const row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email.trim().toLowerCase()) as UserRow | undefined;
  return row ?? null;
}

export function verifyUserPassword(row: UserRow, password: string): boolean {
  return verifyPassword(password, row.password_hash);
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
}

export function createUser(input: CreateUserInput): PublicUser {
  const email = input.email.trim().toLowerCase();
  const existing = findUserByEmail(email);
  if (existing) {
    throw new Error("EMAIL_TAKEN");
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO users (id, email, password_hash, name, created_at, accepted_terms_at, accepted_ethics_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, email, hashPassword(input.password), input.name.trim(), now, now, now);

  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as UserRow;
  return mapUser(row);
}

export function updateProfile(userId: string, name: string): PublicUser {
  db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name.trim(), userId);
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as unknown as UserRow;
  return mapUser(row);
}

export function updatePassword(userId: string, currentPassword: string, newPassword: string): boolean {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow | undefined;
  if (!row) return false;
  if (!verifyUserPassword(row, currentPassword)) return false;
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
    hashPassword(newPassword),
    userId,
  );
  return true;
}

export function updateUnverifiedUser(userId: string, name: string, password: string): void {
  db.prepare(
    "UPDATE users SET name = ?, password_hash = ? WHERE id = ? AND email_verified = 0",
  ).run(name.trim(), hashPassword(password), userId);
}

export function getDemoUser(): PublicUser | null {
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(DEMO_EMAIL) as
    | UserRow
    | undefined;
  return row ? mapUser(row) : null;
}

/* ---------------- Подтверждение почты ---------------- */

export function issueVerificationCode(userId: string): { code: string; expiresAt: string } {
  const code = String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, "0");
  const expiresAt = new Date(Date.now() + CODE_TTL_MIN * 60 * 1000).toISOString();
  db.prepare(
    "UPDATE users SET verification_code = ?, verification_expires = ? WHERE id = ?",
  ).run(code, expiresAt, userId);
  return { code, expiresAt };
}

export function confirmEmailCode(email: string, code: string): PublicUser | null {
  const row = findUserByEmail(email);
  if (!row) return null;
  // Подтверждённая почта не должна давать новую сессию по произвольному коду.
  if (row.email_verified) return null;
  if (!row.verification_code || row.verification_code !== code.trim()) return null;
  if (!row.verification_expires || new Date(row.verification_expires).getTime() < Date.now()) {
    return null;
  }
  db.prepare(
    "UPDATE users SET email_verified = 1, verification_code = NULL, verification_expires = NULL WHERE id = ?",
  ).run(row.id);
  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(row.id) as unknown as UserRow;
  return mapUser(updated);
}

export function isEmailVerified(userId: string): boolean {
  const row = db.prepare("SELECT email_verified FROM users WHERE id = ?").get(userId) as
    | { email_verified: number }
    | undefined;
  return Boolean(row?.email_verified);
}

/* ---------------- Сброс пароля ---------------- */

export function issuePasswordResetCode(userId: string): { code: string; expiresAt: string } {
  const code = String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, "0");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CODE_TTL_MIN * 60 * 1000).toISOString();
  db.prepare(
    `INSERT INTO password_resets (user_id, code, expires_at, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET code = excluded.code,
       expires_at = excluded.expires_at, created_at = excluded.created_at`,
  ).run(userId, code, expiresAt, now.toISOString());
  return { code, expiresAt };
}

export function resetPasswordWithCode(
  email: string,
  code: string,
  newPassword: string,
): PublicUser | null {
  const user = findUserByEmail(email);
  if (!user) return null;
  const reset = db
    .prepare("SELECT code, expires_at FROM password_resets WHERE user_id = ?")
    .get(user.id) as { code: string; expires_at: string } | undefined;
  if (!reset || reset.code !== code.trim()) return null;
  if (new Date(reset.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(user.id);
    return null;
  }

  db.prepare("UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?").run(
    hashPassword(newPassword),
    user.id,
  );
  db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(user.id);
  // Сбрасываем все старые сессии пользователя.
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as unknown as UserRow;
  return mapUser(updated);
}
