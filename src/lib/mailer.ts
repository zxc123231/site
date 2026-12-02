import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { BRAND } from "./brand";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface OutboxEntry extends MailMessage {
  sentAt: string;
}

declare global {
  var __drosgraphOutbox: OutboxEntry[] | undefined;
}

function outbox(): OutboxEntry[] {
  return globalThis.__drosgraphOutbox ?? (globalThis.__drosgraphOutbox = []);
}

export function mailMode(): string {
  const configured = process.env.MAIL_MODE;
  if (configured) return configured;
  // Без явной настройки в production письма не подменяются демо-кодом.
  return process.env.NODE_ENV === "production" ? "smtp" : "mock";
}

function addressFrom(value: string, fallback: string): string {
  const match = value.match(/<([^<>]+)>/);
  const address = (match?.[1] ?? value).trim();
  return address || fallback;
}

function isTransientSmtpError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  if (
    code === "ETIMEDOUT" ||
    code === "ECONNRESET" ||
    code === "ECONNREFUSED" ||
    code === "ESOCKET" ||
    code === "EAI_AGAIN" ||
    code === "ENETUNREACH"
  ) {
    return true;
  }
  const responseCode = (error as { responseCode?: unknown }).responseCode;
  return typeof responseCode === "number" && responseCode >= 400 && responseCode < 500;
}

async function deliver(
  transporter: Transporter,
  options: Parameters<Transporter["sendMail"]>[0],
) {
  try {
    return await transporter.sendMail(options);
  } catch (error) {
    // Одна повторная попытка на транзиентных сетевых ошибках SMTP.
    if (!isTransientSmtpError(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return transporter.sendMail(options);
  }
}

/**
 * Отправка письма.
 * - mock: письмо кладётся в dev-outbox (можно показать код в интерфейсе).
 * - smtp: реальная отправка через настроенный почтовый ящик.
 */
export async function sendMail(message: MailMessage): Promise<void> {
  const mode = mailMode();

  if (mode === "mock") {
    const list = outbox();
    list.push({ ...message, sentAt: new Date().toISOString() });
    if (list.length > 50) list.splice(0, list.length - 50);
    console.log(`[mail:mock] to=${message.to} subject=${message.subject}\n${message.text}`);
    return;
  }

  if (mode === "smtp") {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT ?? 465);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) {
      throw new Error("SMTP не настроен: заполните SMTP_HOST, SMTP_USER, SMTP_PASS");
    }

    const from = process.env.MAIL_FROM?.trim() || `"${BRAND.name}" <${user}>`;
    const envelopeFrom = addressFrom(from, user);
    const replyTo = process.env.MAIL_REPLY_TO?.trim() || undefined;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE !== "false",
      auth: { user, pass },
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      tls: { minVersion: "TLSv1.2" },
      disableFileAccess: true,
      disableUrlAccess: true,
    });

    await deliver(transporter, {
      from,
      envelope: { from: envelopeFrom, to: message.to },
      to: message.to,
      replyTo,
      subject: message.subject,
      text: message.text,
      html: message.html,
      headers: {
        "Auto-Submitted": "auto-generated",
        "X-Auto-Response-Suppress": "All",
      },
    });
    return;
  }

  throw new Error(`Почтовый провайдер «${mode}» не поддерживается`);
}

/** Последние письма для адреса (только demo/mock-режим). */
export function getOutboxFor(email: string): OutboxEntry[] {
  if (mailMode() !== "mock") return [];
  return outbox()
    .filter((entry) => entry.to.toLowerCase() === email.toLowerCase())
    .slice(-5)
    .reverse();
}
