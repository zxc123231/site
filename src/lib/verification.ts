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

const SPAM_HINT = "Если письмо попало в «Спам», отметьте его как «Не спам» — тогда следующие письма будут приходить во «Входящие».";
const AUTO_NOTICE = "Это автоматическое письмо, отвечать на него не нужно.";

function signature(): string {
  return `С уважением,\nкоманда ${BRAND.name}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface CodeEmailContent {
  subject: string;
  title: string;
  intro: string;
  code: string;
  ignoreNote: string;
  extraText?: string[];
  linkUrl?: string | null;
}

function codeEmailText(content: CodeEmailContent): string {
  return [
    "Здравствуйте!",
    "",
    content.intro,
    "",
    content.code,
    "",
    "Код действует 15 минут.",
    ...(content.extraText ?? []),
    content.linkUrl
      ? `Открыть страницу подтверждения: ${content.linkUrl}`
      : "",
    "",
    content.ignoreNote,
    SPAM_HINT,
    "",
    signature(),
    AUTO_NOTICE,
  ]
    .filter((line, index, all) => !(line === "" && all[index - 1] === ""))
    .join("\n");
}

function codeEmailHtml(content: CodeEmailContent): string {
  const brand = escapeHtml(BRAND.name);
  const link = content.linkUrl
    ? `<tr><td align="center" style="padding:20px 0 0">
          <a href="${escapeHtml(content.linkUrl)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#6d28d9;color:#ffffff;font-size:14px;text-decoration:none">Открыть страницу подтверждения</a>
        </td></tr>`
    : "";

  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(content.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f4f7">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7">
      <tr>
        <td align="center" style="padding:24px 12px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e5e5ea;border-radius:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#111111">
            <tr>
              <td style="padding:24px 24px 0">
                <p style="margin:0;font-size:13px;font-weight:700;letter-spacing:.02em;color:#6d28d9">${brand}</p>
                <h1 style="margin:8px 0 0;font-size:20px;line-height:28px;font-weight:700">${escapeHtml(content.title)}</h1>
                <p style="margin:12px 0 0;font-size:14px;line-height:22px;color:#333333">${escapeHtml(content.intro)}</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:20px 24px">
                <table role="presentation" cellpadding="0" cellspacing="0" style="background:#f5f3ff;border-radius:10px">
                  <tr>
                    <td style="padding:14px 28px;font-family:'Courier New',Consolas,monospace;font-size:30px;line-height:36px;letter-spacing:8px;font-weight:700;color:#4c1d95">${escapeHtml(content.code)}</td>
                  </tr>
                </table>
                <p style="margin:12px 0 0;font-size:13px;line-height:20px;color:#555555">Код действует 15 минут.</p>
              </td>
            </tr>
            ${link}
            <tr>
              <td style="padding:20px 24px 0">
                <p style="margin:0;font-size:12px;line-height:18px;color:#666666">${escapeHtml(content.ignoreNote)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 24px 24px">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #ececf1">
                  <tr>
                    <td style="padding:16px 0 0;font-size:13px;line-height:20px;color:#333333">
                      С уважением,<br>
                      команда ${brand}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 0 0;font-size:11px;line-height:16px;color:#888888">
                      ${escapeHtml(SPAM_HINT)}<br>
                      ${escapeHtml(AUTO_NOTICE)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendVerificationEmail(email: string, code: string): Promise<void> {
  const linkUrl = verificationLink(email, code);
  const content: CodeEmailContent = {
    subject: `${BRAND.name}: подтверждение почты`,
    title: "Подтверждение почты",
    intro: `Вы регистрируетесь в ${BRAND.name}. Введите этот код на странице подтверждения:`,
    code,
    ignoreNote: `Если вы не регистрировались в ${BRAND.name}, просто проигнорируйте письмо — без кода аккаунт не активируется.`,
    extraText: linkUrl ? [] : [`Вернитесь на сайт ${BRAND.name} и введите код вручную.`],
    linkUrl,
  };

  await sendMail({
    to: email,
    subject: content.subject,
    text: codeEmailText(content),
    html: codeEmailHtml(content),
  });
}

export function devCodeIfMock(code: string): string | undefined {
  return mailMode() === "mock" ? code : undefined;
}

export async function sendPasswordResetEmail(email: string, code: string): Promise<void> {
  const content: CodeEmailContent = {
    subject: `${BRAND.name}: сброс пароля`,
    title: "Сброс пароля",
    intro: `Вы запросили сброс пароля в ${BRAND.name}. Введите этот код на странице восстановления:`,
    code,
    ignoreNote: "Если вы не запрашивали сброс, просто проигнорируйте письмо — текущий пароль останется прежним.",
  };

  await sendMail({
    to: email,
    subject: content.subject,
    text: codeEmailText(content),
    html: codeEmailHtml(content),
  });
}
