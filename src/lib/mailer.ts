import nodemailer from "nodemailer";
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
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE !== "false",
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: process.env.MAIL_FROM ?? `"${BRAND.name}" <${user}>`,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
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
