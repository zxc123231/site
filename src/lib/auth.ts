import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { hashPassword, verifyPassword } from "./password";
import type { PublicUser } from "./types";

export const SESSION_COOKIE = "argus_session";
const SESSION_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  created_at: string;
}

function mapUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
  };
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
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
      `SELECT u.id, u.email, u.password_hash, u.name, u.created_at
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

export function getDemoUser(): PublicUser | null {
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get("demo@argus.local") as
    | UserRow
    | undefined;
  return row ? mapUser(row) : null;
}
