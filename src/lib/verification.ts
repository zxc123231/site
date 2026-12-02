import { BRAND } from "./brand";
import { mailMode, sendMail } from "./mailer";

/**
 * Ссылка в письме имеет смысл только на публичном https-домене.
 * localhost и *.local в письмах — верный признак спама, поэтому их не шлём.
 */
function publicBaseUrl(): string | null {
  const raw = process.env.APP_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.endsWith(".local")
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function verificationLink(email: string, code: string): string | null {
  const base = publicBaseUrl();
  if (!base) return null;
  const params = new URLSearchParams({ email, code });
  return `${base}/verify?${params.toString()}`;
}

function spamHint(): string {
  return "Если письмо попало в «Спам», отметьте его как «Не спам» — тогда следующие письма будут приходить во «Входящие».";
}

export async function sendVerificationEmail(email: string, code: string): Promise<void> {
  const link = verificationLink(email, code);
  const subject = `${BRAND.name}: подтверждение почты`;
  const text = [
    "Здравствуйте!",
    "",
    `Вы регистрируетесь в ${BRAND.name}. Код подтверждения:`,
    "",
    code,
    "",
    "Код действует 15 минут.",
    link
      ? `Открыть страницу подтверждения: ${link}`
      : "Вернитесь на сайт DrosGraph и введите код вручную.",
    "",
    `Если вы не регистрировались в ${BRAND.name}, просто проигнорируйте письмо — без кода аккаунт не активируется.`,
    spamHint(),
    "",
    "Это автоматическое письмо, отвечать на него не нужно.",
  ].join("\n");

  const linkHtml = link
    ? `<p style="margin:20px 0 0;font-size:14px;line-height:22px">
         <a href="${link.replace(/&/g, "&amp;")}" style="color:#6d28d9">Открыть страницу подтверждения</a>
       </p>`
    : `<p style="margin:20px 0 0;font-size:14px;line-height:22px;color:#444">
         Вернитесь на сайт ${BRAND.name} и введите код вручную.
       </p>`;

  const html = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background:#f5f5f7">
    <div style="max-width:480px;margin:0 auto;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#111">
      <div style="background:#ffffff;border:1px solid #e5e5ea;border-radius:12px;padding:24px">
        <p style="margin:0 0 4px;font-size:13px;font-weight:600;letter-spacing:.02em;color:#6d28d9">${BRAND.name}</p>
        <h1 style="margin:0 0 16px;font-size:20px;line-height:28px">Подтверждение почты</h1>
        <p style="margin:0;font-size:14px;line-height:22px;color:#333">
          Вы регистрируетесь в ${BRAND.name}. Введите этот код на странице подтверждения:
        </p>
        <p style="margin:20px 0;font-size:32px;line-height:40px;letter-spacing:8px;font-weight:700;text-align:center;background:#f5f3ff;border-radius:8px;padding:12px 0">${code}</p>
        <p style="margin:0;font-size:13px;line-height:20px;color:#555">Код действует 15 минут.</p>
        ${linkHtml}
        <p style="margin:20px 0 0;font-size:12px;line-height:18px;color:#777">
          Если вы не регистрировались в ${BRAND.name}, просто проигнорируйте письмо — без кода аккаунт не активируется.
        </p>
        <p style="margin:12px 0 0;font-size:12px;line-height:18px;color:#777">${spamHint()}</p>
        <p style="margin:12px 0 0;font-size:12px;line-height:18px;color:#999">
          Это автоматическое письмо, отвечать на него не нужно.
        </p>
      </div>
    </div>
  </body>
</html>`;

  await sendMail({ to: email, subject, text, html });
}

export function devCodeIfMock(code: string): string | undefined {
  return mailMode() === "mock" ? code : undefined;
}

export async function sendPasswordResetEmail(email: string, code: string): Promise<void> {
  const subject = `${BRAND.name}: сброс пароля`;
  const text = [
    "Здравствуйте!",
    "",
    `Вы запросили сброс пароля в ${BRAND.name}. Код:`,
    "",
    code,
    "",
    "Код действует 15 минут. Введите его на странице восстановления пароля.",
    "",
    "Если вы не запрашивали сброс, просто проигнорируйте письмо — текущий пароль останется прежним.",
    spamHint(),
    "",
    "Это автоматическое письмо, отвечать на него не нужно.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background:#f5f5f7">
    <div style="max-width:480px;margin:0 auto;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#111">
      <div style="background:#ffffff;border:1px solid #e5e5ea;border-radius:12px;padding:24px">
        <p style="margin:0 0 4px;font-size:13px;font-weight:600;letter-spacing:.02em;color:#6d28d9">${BRAND.name}</p>
        <h1 style="margin:0 0 16px;font-size:20px;line-height:28px">Сброс пароля</h1>
        <p style="margin:0;font-size:14px;line-height:22px;color:#333">
          Вы запросили сброс пароля. Введите этот код на странице восстановления:
        </p>
        <p style="margin:20px 0;font-size:32px;line-height:40px;letter-spacing:8px;font-weight:700;text-align:center;background:#f5f3ff;border-radius:8px;padding:12px 0">${code}</p>
        <p style="margin:0;font-size:13px;line-height:20px;color:#555">Код действует 15 минут.</p>
        <p style="margin:20px 0 0;font-size:12px;line-height:18px;color:#777">
          Если вы не запрашивали сброс, просто проигнорируйте письмо — текущий пароль останется прежним.
        </p>
        <p style="margin:12px 0 0;font-size:12px;line-height:18px;color:#777">${spamHint()}</p>
        <p style="margin:12px 0 0;font-size:12px;line-height:18px;color:#999">
          Это автоматическое письмо, отвечать на него не нужно.
        </p>
      </div>
    </div>
  </body>
</html>`;

  await sendMail({ to: email, subject, text, html });
}
