/**
 * Проверка SMTP-настроек из .env.local.
 * Запуск: node --env-file=.env.local scripts/test-smtp.mjs [получатель]
 */
import nodemailer from "nodemailer";

const host = process.env.SMTP_HOST;
const port = Number(process.env.SMTP_PORT ?? 465);
const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;
const to = process.argv[2] ?? user;

if (!host || !user || !pass) {
  console.error("SMTP_HOST / SMTP_USER / SMTP_PASS не заданы");
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host,
  port,
  secure: process.env.SMTP_SECURE !== "false",
  auth: { user, pass },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 20000,
});

try {
  await transporter.verify();
  console.log("SMTP: соединение и авторизация успешны");
  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM ?? `"DrosGraph" <${user}>`,
    to,
    subject: "DrosGraph: проверка почты",
    text: "Это тестовое письмо. Если вы его видите — отправка кодов подтверждения настроена.",
    html: "<p>Это тестовое письмо. Если вы его видите — отправка кодов подтверждения настроена.</p>",
  });
  console.log("Письмо отправлено:", info.messageId, "→", to);
} catch (error) {
  console.error("SMTP ошибка:", error.code ?? "", error.message);
  process.exit(1);
}
