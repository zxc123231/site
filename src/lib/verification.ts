import { BRAND } from "./brand";
import { mailMode, sendMail } from "./mailer";

export function verificationLink(email: string, code: string): string {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const params = new URLSearchParams({ email, code });
  return `${base}/verify?${params.toString()}`;
}

export async function sendVerificationEmail(email: string, code: string): Promise<void> {
  const link = verificationLink(email, code);
  const subject = `${BRAND.name}: код подтверждения ${code}`;
  const text = [
    `Здравствуйте!`,
    ``,
    `Ваш код подтверждения ${BRAND.name}: ${code}`,
    `Код действует 15 минут.`,
    ``,
    `Или откройте ссылку: ${link}`,
    ``,
    `Если вы не регистрировались в ${BRAND.name}, просто проигнорируйте это письмо.`,
  ].join("\n");
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">
      <h2 style="margin:0 0 8px">${BRAND.name}</h2>
      <p style="color:#444">Подтвердите почту, чтобы завершить регистрацию.</p>
      <p style="font-size:32px;letter-spacing:6px;font-weight:700;margin:16px 0">${code}</p>
      <p style="color:#666;font-size:13px">Код действует 15 минут.</p>
      <p style="margin:20px 0">
        <a href="${link}" style="background:#8b5cf6;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Подтвердить почту</a>
      </p>
      <p style="color:#888;font-size:12px">Если вы не регистрировались в ${BRAND.name}, проигнорируйте это письмо.</p>
    </div>`;
  await sendMail({ to: email, subject, text, html });
}

export function devCodeIfMock(code: string): string | undefined {
  return mailMode() === "mock" ? code : undefined;
}

export async function sendPasswordResetEmail(email: string, code: string): Promise<void> {
  const subject = `${BRAND.name}: сброс пароля, код ${code}`;
  const text = [
    `Здравствуйте!`,
    ``,
    `Код для сброса пароля в ${BRAND.name}: ${code}`,
    `Код действует 15 минут.`,
    ``,
    `Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо —`,
    `текущий пароль останется прежним.`,
  ].join("\n");
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">
      <h2 style="margin:0 0 8px">${BRAND.name}</h2>
      <p style="color:#444">Вы запросили сброс пароля.</p>
      <p style="font-size:32px;letter-spacing:6px;font-weight:700;margin:16px 0">${code}</p>
      <p style="color:#666;font-size:13px">Код действует 15 минут.</p>
      <p style="color:#888;font-size:12px">Если вы не запрашивали сброс, проигнорируйте письмо — пароль останется прежним.</p>
    </div>`;
  await sendMail({ to: email, subject, text, html });
}
