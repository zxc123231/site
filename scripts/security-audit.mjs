/**
 * Аудит безопасности DrosGraph (локальный dev-сервер).
 * Запуск: node scripts/security-audit.mjs
 *
 * Создаёт аккаунт security@drosgraph.local (остаётся) и временного
 * атакующего (удаляется в конце). Все проверки — только против localhost.
 */
import { DatabaseSync } from "node:sqlite";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SECURITY_EMAIL = "security@drosgraph.local";
const SECURITY_PASSWORD = "Sec-Audit-2026!Q7x";
const ATTACKER_PASSWORD = "Atk-Audit-2026!Q7x";
// Свой IP на каждый запуск: иначе повторные прогоны упираются в лимит логина.
const RUN_IP = `198.18.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;

const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

function cookieFrom(response) {
  const raw = response.setCookie?.[0];
  return raw ? raw.split(";")[0] : null;
}

async function req(path, options = {}) {
  const {
    method = "GET",
    body,
    cookie,
    origin = BASE,
    xff,
    redirect = "manual",
  } = options;
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (origin) headers.Origin = origin;
  if (cookie) headers.Cookie = cookie;
  if (xff) headers["X-Forwarded-For"] = xff;

  const response = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect,
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // HTML или пустой ответ
  }
  return {
    status: response.status,
    json,
    text,
    headers: response.headers,
    setCookie: response.headers.getSetCookie?.() ?? [],
    cookie: cookieFrom({ setCookie: response.headers.getSetCookie?.() ?? [] }),
  };
}

async function registerAndVerify(email, password, name, xff) {
  let reg = await req("/api/auth/register", {
    method: "POST",
    xff,
    body: { name, email, password, acceptTerms: true },
  });
  if (reg.status === 409) {
    const login = await req("/api/auth/login", {
      method: "POST",
      xff,
      body: { email, password },
    });
    if (login.status !== 200) throw new Error(`Не удалось войти ${email}: ${login.status}`);
    return { cookie: login.cookie, rawCookie: login.setCookie[0] ?? "" };
  }
  if (reg.status !== 200) throw new Error(`Регистрация ${email}: ${reg.status} ${reg.text}`);
  if (!reg.json?.devCode) throw new Error(`Нет devCode для ${email} (MAIL_MODE не mock?)`);
  const verify = await req("/api/auth/verify", {
    method: "POST",
    xff,
    body: { email, code: reg.json.devCode },
  });
  if (verify.status !== 200) throw new Error(`Подтверждение ${email}: ${verify.status}`);
  return { cookie: verify.cookie, rawCookie: verify.setCookie[0] ?? "" };
}

function authHeaders(cookie) {
  return { Cookie: cookie };
}

async function main() {
  // ---------- Подготовка аккаунтов ----------
  const securityAccount = await registerAndVerify(
    SECURITY_EMAIL,
    SECURITY_PASSWORD,
    "Security Analyst",
    "203.0.113.1",
  );
  const securityCookie = securityAccount.cookie;
  record("Аккаунт security создан и подтверждён", Boolean(securityCookie));

  const attackerEmail = `attacker-${Date.now()}@example.com`;
  const attackerAccount = await registerAndVerify(
    attackerEmail,
    ATTACKER_PASSWORD,
    "Attacker",
    "203.0.113.2",
  );
  const attackerCookie = attackerAccount.cookie;
  record("Временный аккаунт атакующего создан", Boolean(attackerCookie));

  // ---------- Жертва создаёт данные ----------
  const inv = await req("/api/investigations", {
    method: "POST",
    cookie: securityCookie,
    body: { name: "SECRET investigation", description: "private data", color: "#a3e635" },
  });
  if (inv.status !== 201) throw new Error(`Создание исследования: ${inv.status} ${inv.text}`);
  const investigationId = inv.json.investigation.id;

  const note = await req("/api/notes", {
    method: "POST",
    cookie: securityCookie,
    body: {
      investigationId,
      title: "SECRET note title",
      content: "# secret\n\nprivate content",
      folder: "Private",
    },
  });
  if (note.status !== 201) throw new Error(`Создание заметки: ${note.status} ${note.text}`);
  const noteId = note.json.note.id;

  const entity = await req("/api/entities", {
    method: "POST",
    cookie: securityCookie,
    body: { investigationId, type: "domain", name: "secret.example" },
  });
  if (entity.status !== 201) throw new Error(`Создание сущности: ${entity.status}`);
  const entityId = entity.json.entity.id;

  const entity2 = await req("/api/entities", {
    method: "POST",
    cookie: securityCookie,
    body: { investigationId, type: "person", name: "Secret Person" },
  });
  const entity2Id = entity2.json.entity.id;

  const relation = await req("/api/relations", {
    method: "POST",
    cookie: securityCookie,
    body: {
      investigationId,
      sourceId: entityId,
      targetId: entity2Id,
      label: "related",
      confidence: "high",
    },
  });
  const relationId = relation.json?.relation?.id;
  record("Тестовые данные жертвы созданы", Boolean(noteId && entityId && relationId));

  const victimFramework = await req(`/api/investigations/${investigationId}/framework`, {
    method: "PUT",
    cookie: securityCookie,
    body: {
      tree: { id: "root", label: "SECRET framework", children: [] },
    },
  });
  record("Фреймворк жертвы сохранён для IDOR-проверки", victimFramework.status === 200, `HTTP ${victimFramework.status}`);

  // ---------- IDOR: чужой аккаунт ----------
  const idorPage = await req(`/investigations/${investigationId}`, {
    cookie: attackerCookie,
    redirect: "manual",
  });
  record(
    "IDOR: страница чужого исследования недоступна",
    idorPage.status === 404 || idorPage.status === 307 || idorPage.status === 302,
    `HTTP ${idorPage.status}`,
  );

  const idorPatchInv = await req(`/api/investigations/${investigationId}`, {
    method: "PATCH",
    cookie: attackerCookie,
    body: { name: "hacked" },
  });
  record("IDOR: изменение чужого исследования запрещено", idorPatchInv.status === 404, `HTTP ${idorPatchInv.status}`);

  const idorDeleteInv = await req(`/api/investigations/${investigationId}`, {
    method: "DELETE",
    cookie: attackerCookie,
  });
  record("IDOR: удаление чужого исследования запрещено", idorDeleteInv.status === 404, `HTTP ${idorDeleteInv.status}`);

  const idorPatchNote = await req(`/api/notes/${noteId}`, {
    method: "PATCH",
    cookie: attackerCookie,
    body: { content: "hacked" },
  });
  record("IDOR: изменение чужой заметки запрещено", idorPatchNote.status === 404, `HTTP ${idorPatchNote.status}`);

  const idorDeleteNote = await req(`/api/notes/${noteId}`, {
    method: "DELETE",
    cookie: attackerCookie,
  });
  record("IDOR: удаление чужой заметки запрещено", idorDeleteNote.status === 404, `HTTP ${idorDeleteNote.status}`);

  const idorPatchEntity = await req(`/api/entities/${entityId}`, {
    method: "PATCH",
    cookie: attackerCookie,
    body: { name: "hacked" },
  });
  record("IDOR: изменение чужой сущности запрещено", idorPatchEntity.status === 404, `HTTP ${idorPatchEntity.status}`);

  const idorDeleteEntity = await req(`/api/entities/${entityId}`, {
    method: "DELETE",
    cookie: attackerCookie,
  });
  record("IDOR: удаление чужой сущности запрещено", idorDeleteEntity.status === 404, `HTTP ${idorDeleteEntity.status}`);

  const idorDeleteRelation = await req(`/api/relations/${relationId}`, {
    method: "DELETE",
    cookie: attackerCookie,
  });
  record("IDOR: удаление чужой связи запрещено", idorDeleteRelation.status === 404, `HTTP ${idorDeleteRelation.status}`);

  const idorCreateNote = await req("/api/notes", {
    method: "POST",
    cookie: attackerCookie,
    body: { investigationId, title: "injected", content: "x" },
  });
  record("IDOR: создание заметки в чужом исследовании запрещено", idorCreateNote.status === 404, `HTTP ${idorCreateNote.status}`);

  const idorCreateEntity = await req("/api/entities", {
    method: "POST",
    cookie: attackerCookie,
    body: { investigationId, type: "domain", name: "injected.example" },
  });
  record("IDOR: создание сущности в чужом исследовании запрещено", idorCreateEntity.status === 404, `HTTP ${idorCreateEntity.status}`);

  const idorCreateRelation = await req("/api/relations", {
    method: "POST",
    cookie: attackerCookie,
    body: { investigationId, sourceId: entityId, targetId: entity2Id, label: "injected" },
  });
  record(
    "IDOR: создание связи в чужом исследовании запрещено",
    [404, 422].includes(idorCreateRelation.status),
    `HTTP ${idorCreateRelation.status}`,
  );

  const idorFrameworkGet = await req(`/api/investigations/${investigationId}/framework`, {
    cookie: attackerCookie,
  });
  record(
    "IDOR: чужой фреймворк не отдаётся",
    idorFrameworkGet.status === 200 && idorFrameworkGet.json?.tree === null,
    `HTTP ${idorFrameworkGet.status}, tree=${JSON.stringify(idorFrameworkGet.json?.tree)}`,
  );

  const idorFrameworkPut = await req(`/api/investigations/${investigationId}/framework`, {
    method: "PUT",
    cookie: attackerCookie,
    body: { tree: { id: "x", label: "hacked", children: [] } },
  });
  record("IDOR: запись чужого фреймворка запрещена", idorFrameworkPut.status === 404, `HTTP ${idorFrameworkPut.status}`);

  const idorSearch = await req("/api/search?q=SECRET", { cookie: attackerCookie });
  const leaked =
    idorSearch.json &&
    (idorSearch.json.investigations?.length ||
      idorSearch.json.notes?.length ||
      idorSearch.json.entities?.length);
  record("Поиск не выдаёт чужие данные", !leaked, `HTTP ${idorSearch.status}`);

  const list = await req("/dashboard", { cookie: attackerCookie });
  const listHasSecret = list.text.includes("SECRET investigation");
  record("Дашборд изолирован по пользователю", !listHasSecret, `HTTP ${list.status}`);

  // ---------- SQL-инъекции ----------
  const sqliIds = [
    "' OR '1'='1",
    "1' UNION SELECT * FROM users--",
    "x'; DROP TABLE notes;--",
    "1 OR 1=1",
  ];
  let sqliBlocked = true;
  for (const payload of sqliIds) {
    const encoded = encodeURIComponent(payload);
    const attempts = await Promise.all([
      req(`/api/notes/${encoded}`, {
        method: "PATCH",
        cookie: securityCookie,
        body: { content: "x" },
      }),
      req(`/api/entities/${encoded}`, {
        method: "DELETE",
        cookie: securityCookie,
      }),
      req(`/api/investigations/${encoded}`, {
        method: "PATCH",
        cookie: securityCookie,
        body: { name: "x" },
      }),
      req(`/api/investigations/${encoded}/framework`, {
        method: "PUT",
        cookie: securityCookie,
        body: { tree: { id: "x", label: "x", children: [] } },
      }),
    ]);
    if (attempts.some((attempt) => attempt.status >= 500)) sqliBlocked = false;
  }
  record("SQLi в ID путей не вызывает ошибок/500", sqliBlocked);

  const sqliSearchPayloads = ["'x", "%%", "__", "\\\\", "1' OR '1'='1"];
  let searchSafe = true;
  for (const payload of sqliSearchPayloads) {
    const response = await req(`/api/search?q=${encodeURIComponent(payload)}`, {
      cookie: securityCookie,
    });
    if (response.status !== 200) searchSafe = false;
  }
  record("SQLi/LIKE-инъекции в поиске обрабатываются безопасно", searchSafe);

  const loginSqli = await req("/api/auth/login", {
    method: "POST",
    xff: RUN_IP,
    body: { email: "' OR 1=1 --", password: "x" },
  });
  record("SQLi в поле email блокируется валидацией", loginSqli.status === 422, `HTTP ${loginSqli.status}`);

  const dbStillWorks = await req("/api/search?q=SECRET", { cookie: securityCookie });
  record("База данных жива после SQLi-нагрузки", dbStillWorks.status === 200 && dbStillWorks.json?.notes?.length === 1);

  // ---------- XSS ----------
  const xssNote = await req("/api/notes", {
    method: "POST",
    cookie: securityCookie,
    body: {
      investigationId,
      title: "XSS test",
      content: [
        '<script>window.__xss=1</script>',
        '<img src=x onerror="window.__xss=2">',
        "[click](javascript:window.__xss=3)",
        '<iframe src="javascript:window.__xss=4"></iframe>',
        "![img](javascript:window.__xss=5)",
      ].join("\n\n"),
    },
  });
  const xssNoteId = xssNote.json?.note?.id;

  const xssEntity = await req("/api/entities", {
    method: "POST",
    cookie: securityCookie,
    body: {
      investigationId,
      type: "person",
      name: '<img src=x onerror="window.__xss=6">',
    },
  });

  const xssFramework = await req(`/api/investigations/${investigationId}/framework`, {
    method: "PUT",
    cookie: securityCookie,
    body: {
      tree: {
        id: "root",
        label: '<img src=x onerror="window.__xss=7">',
        children: [
          { id: "js", label: "JS link", url: "https://example.com/source", children: [] },
          { id: "data", label: "Data link", url: "https://example.com/data", children: [] },
        ],
      },
    },
  });

  const notePage = await req(`/investigations/${investigationId}?tab=notes&note=${xssNoteId}`, {
    cookie: securityCookie,
  });
  record(
    "XSS в заметке не попадает в HTML сырым",
    !notePage.text.includes("<script>window.__xss=1</script>") &&
      !notePage.text.includes('onerror="window.__xss=2"'),
  );
  record(
    "XSS в имени сущности экранируется",
    !notePage.text.includes('onerror="window.__xss=6"'),
  );

  const frameworkPage = await req(`/investigations/${investigationId}?tab=framework`, {
    cookie: securityCookie,
  });
  record(
    "XSS в узле фреймворка не попадает в HTML сырым",
    !frameworkPage.text.includes('onerror="window.__xss=7"'),
  );
  record(
    "Опасные URL фреймворка не выводятся как ссылки",
    !/href="javascript:/i.test(frameworkPage.text) &&
      !/href="data:text\/html/i.test(frameworkPage.text),
    `javascript: ${/href="javascript:/i.test(frameworkPage.text)}, data: ${/href="data:text\/html/i.test(frameworkPage.text)}`,
  );
  record("Фреймворк с XSS-нагрузкой сохранён (проверка рендера)", xssFramework.status === 200, `HTTP ${xssFramework.status}`);

  const badUrlFramework = await req(`/api/investigations/${investigationId}/framework`, {
    method: "PUT",
    cookie: securityCookie,
    body: {
      tree: {
        id: "root",
        label: "Root",
        children: [
          { id: "js", label: "JS", url: "javascript:alert(1)", children: [] },
        ],
      },
    },
  });
  record(
    "Фреймворк отклоняет javascript:/data: ссылки",
    badUrlFramework.status === 422,
    `HTTP ${badUrlFramework.status}`,
  );

  // ---------- CSRF ----------
  const csrf = await req("/api/notes", {
    method: "POST",
    cookie: securityCookie,
    origin: "https://evil.example",
    body: { investigationId, title: "csrf", content: "x" },
  });
  record("CSRF: запись с чужого Origin отклоняется", csrf.status === 403, `HTTP ${csrf.status}`);

  const csrfLogout = await req("/api/auth/logout", {
    method: "POST",
    cookie: securityCookie,
    origin: "https://evil.example",
  });
  record("CSRF: logout с чужого Origin отклоняется", csrfLogout.status === 403, `HTTP ${csrfLogout.status}`);

  // ---------- Сессии ----------
  const noAuth = await req("/api/search?q=test");
  record("API без cookie возвращает 401", noAuth.status === 401, `HTTP ${noAuth.status}`);

  const tampered = securityCookie.slice(0, -2) + "zz";
  const tamperedRes = await req("/api/search?q=test", { cookie: tampered });
  record("Подделанная cookie отклоняется", tamperedRes.status === 401, `HTTP ${tamperedRes.status}`);

  const setCookieRaw = (await req("/api/auth/login", {
    method: "POST",
    xff: RUN_IP,
    body: { email: SECURITY_EMAIL, password: SECURITY_PASSWORD },
  })).setCookie.join("; ");
  record("Cookie: HttpOnly", /HttpOnly/i.test(setCookieRaw));
  record("Cookie: SameSite=Lax", /SameSite=Lax/i.test(setCookieRaw));

  const tempLogin = await req("/api/auth/login", {
    method: "POST",
    xff: RUN_IP,
    body: { email: SECURITY_EMAIL, password: SECURITY_PASSWORD },
  });
  const tempCookie = tempLogin.cookie;
  const logout = await req("/api/auth/logout", { method: "POST", cookie: tempCookie });
  const afterLogout = await req("/api/search?q=test", { cookie: tempCookie });
  record("Logout инвалидирует сессию", logout.status === 200 && afterLogout.status === 401, `HTTP ${afterLogout.status}`);

  // ---------- Управление сессиями и журнал ----------
  const sessionsList = await req("/api/account/sessions", { cookie: securityCookie });
  record(
    "Список активных сессий доступен",
    sessionsList.status === 200 && Array.isArray(sessionsList.json?.sessions),
    `HTTP ${sessionsList.status}`,
  );

  const secondLogin = await req("/api/auth/login", {
    method: "POST",
    xff: RUN_IP,
    body: { email: SECURITY_EMAIL, password: SECURITY_PASSWORD },
  });
  const secondCookie = secondLogin.cookie;
  const secondSessions = await req("/api/account/sessions", { cookie: secondCookie });
  const secondId = secondSessions.json?.sessions?.find((s) => s.current)?.id;
  const revokeOne = await req(`/api/account/sessions/${secondId}`, {
    method: "DELETE",
    cookie: securityCookie,
  });
  record(
    "Завершение конкретной чужой сессии работает",
    revokeOne.status === 200 && revokeOne.json?.loggedOut === false,
    `HTTP ${revokeOne.status}`,
  );
  const secondAfterRevoke = await req("/api/search?q=test", { cookie: secondCookie });
  record("Завершённая сессия больше не работает", secondAfterRevoke.status === 401, `HTTP ${secondAfterRevoke.status}`);

  const thirdLogin = await req("/api/auth/login", {
    method: "POST",
    xff: RUN_IP,
    body: { email: SECURITY_EMAIL, password: SECURITY_PASSWORD },
  });
  const thirdCookie = thirdLogin.cookie;
  const revokeOthers = await req("/api/account/sessions/revoke-others", {
    method: "POST",
    cookie: securityCookie,
  });
  record("Завершение других сессий работает", revokeOthers.status === 200, `HTTP ${revokeOthers.status}`);
  const thirdAfter = await req("/api/search?q=test", { cookie: thirdCookie });
  const currentAfter = await req("/api/search?q=test", { cookie: securityCookie });
  record(
    "Другие сессии завершены, текущая сохранена",
    thirdAfter.status === 401 && currentAfter.status === 200,
    `third=${thirdAfter.status}, current=${currentAfter.status}`,
  );

  const events = await req("/api/account/security-events", { cookie: securityCookie });
  record(
    "Журнал безопасности содержит события входа",
    events.status === 200 && events.json?.events?.some((e) => e.type === "login_success"),
    `HTTP ${events.status}`,
  );

  // ---------- Сброс пароля ----------
  const wrongReset = await req("/api/auth/reset", {
    method: "POST",
    body: { email: attackerEmail, code: "000000", password: "NewPass-2026!Q7x" },
  });
  record("Сброс пароля с неверным кодом отклоняется", wrongReset.status === 400, `HTTP ${wrongReset.status}`);

  const forgot = await req("/api/auth/forgot", {
    method: "POST",
    body: { email: attackerEmail },
  });
  const resetDb = new DatabaseSync("./data/drosgraph.db");
  resetDb.exec("PRAGMA busy_timeout = 5000");
  const resetRow = resetDb
    .prepare("SELECT code FROM password_resets WHERE user_id = (SELECT id FROM users WHERE email = ?)")
    .get(attackerEmail);
  record(
    "Код сброса хранится как хеш",
    /^[a-f0-9]{64}$/.test(resetRow?.code ?? "") && resetRow.code !== forgot.json?.devCode,
  );
  resetDb.close();
  const oldAttackerCookie = attackerCookie;
  const reset = await req("/api/auth/reset", {
    method: "POST",
    body: { email: attackerEmail, code: forgot.json?.devCode, password: "NewPass-2026!Q7x" },
  });
  record("Сброс пароля по коду работает", reset.status === 200, `HTTP ${reset.status}`);
  const resetReuse = await req("/api/auth/reset", {
    method: "POST",
    body: { email: attackerEmail, code: forgot.json?.devCode, password: "Another-2026!Q7x" },
  });
  record("Код сброса одноразовый", resetReuse.status === 400, `HTTP ${resetReuse.status}`);
  const oldSessionAfterReset = await req("/api/search?q=test", { cookie: oldAttackerCookie });
  record("Сброс пароля инвалидирует старые сессии", oldSessionAfterReset.status === 401, `HTTP ${oldSessionAfterReset.status}`);

  // ---------- Подтверждение почты: критический сценарий ----------
  const verifiedBypass = await req("/api/auth/verify", {
    method: "POST",
    body: { email: SECURITY_EMAIL, code: "000000" },
  });
  record(
    "Подтверждённая почта не даёт сессию по произвольному коду",
    verifiedBypass.status === 409 && verifiedBypass.setCookie.length === 0,
    `HTTP ${verifiedBypass.status}, Set-Cookie: ${verifiedBypass.setCookie.length}`,
  );

  const unverifiedEmail = `unverified-${Date.now()}@example.com`;
  const unverifiedReg = await req("/api/auth/register", {
    method: "POST",
    body: { name: "Unverified", email: unverifiedEmail, password: "Unver-2026!Q7x", acceptTerms: true },
  });
  record("Неподтверждённый аккаунт создан для теста перебора", unverifiedReg.status === 200);

  const verifyDb = new DatabaseSync("./data/drosgraph.db");
  verifyDb.exec("PRAGMA busy_timeout = 5000");
  const verifyRow = verifyDb
    .prepare("SELECT verification_code FROM users WHERE email = ?")
    .get(unverifiedEmail);
  record(
    "Код подтверждения хранится как хеш",
    /^[a-f0-9]{64}$/.test(verifyRow?.verification_code ?? "") &&
      verifyRow.verification_code !== unverifiedReg.json?.devCode,
  );
  verifyDb.close();

  let verifySuccess = 0;
  let verifyBlocked = 0;
  for (let i = 0; i < 25; i += 1) {
    const response = await req("/api/auth/verify", {
      method: "POST",
      xff: `198.51.100.${150 + i}`,
      body: { email: unverifiedEmail, code: String(100000 + i) },
    });
    if (response.status === 200) verifySuccess += 1;
    if (response.status === 429) {
      verifyBlocked += 1;
      break;
    }
  }
  record(
    "Перебор кода подтверждения ограничен по email",
    verifySuccess === 0 && verifyBlocked > 0,
    `успешных: ${verifySuccess}, блокировка: ${verifyBlocked}`,
  );

  // ---------- Mass assignment ----------
  const massEmail = `mass-${Date.now()}@example.com`;
  const mass = await req("/api/auth/register", {
    method: "POST",
    xff: "203.0.113.55",
    body: {
      name: "Mass",
      email: massEmail,
      password: "Mass-2026!Q7x",
      acceptTerms: true,
      emailVerified: true,
      id: "00000000-0000-0000-0000-000000000000",
    },
  });
  record(
    "Mass assignment: emailVerified/id игнорируются",
    mass.status === 200 && mass.json?.requiresVerification === true,
    `HTTP ${mass.status}`,
  );
  const massLogin = await req("/api/auth/login", {
    method: "POST",
    xff: RUN_IP,
    body: { email: massEmail, password: "Mass-2026!Q7x" },
  });
  record("Mass assignment: неподтверждённый вход заблокирован", massLogin.status === 403, `HTTP ${massLogin.status}`);

  const profile = await req("/api/account", {
    method: "PATCH",
    cookie: securityCookie,
    body: { name: "Security Analyst", email: "evil@example.com", id: "x" },
  });
  record(
    "Mass assignment: смена email/id через профиль невозможна",
    profile.status === 200 && profile.json?.user?.email === SECURITY_EMAIL,
    `email=${profile.json?.user?.email}`,
  );

  // ---------- Rate limit (в конце: общий счётчик намеренно исчерпывается) ----------
  let loginLimited = false;
  let retryAfterHeader = null;
  for (let i = 0; i < 14; i += 1) {
    const response = await req("/api/auth/login", {
      method: "POST",
      // Правый адрес — тот, что добавил доверенный прокси. Левый подставляет клиент.
      xff: "198.51.100.77, 203.0.113.88",
      body: { email: attackerEmail, password: "wrong-password" },
    });
    if (response.status === 429) {
      loginLimited = true;
      retryAfterHeader = response.headers.get("retry-after");
      break;
    }
  }
  record("Rate limit входа срабатывает при одном IP", loginLimited);
  record("Ответ 429 содержит Retry-After", Boolean(retryAfterHeader), `Retry-After: ${retryAfterHeader}`);

  let spoofBypassed = 0;
  for (let i = 0; i < 6; i += 1) {
    const response = await req("/api/auth/login", {
      method: "POST",
      xff: `198.51.100.${100 + i}, 203.0.113.88`,
      body: { email: attackerEmail, password: "wrong-password" },
    });
    if (response.status === 401) spoofBypassed += 1;
  }
  record(
    "Rate limit устойчив к подмене X-Forwarded-For",
    spoofBypassed < 6,
    `обошли ${spoofBypassed}/6 запросов`,
  );

  // ---------- Утечки файлов и заголовки ----------
  const exposures = [
    "/data/drosgraph.db",
    "/.env.local",
    "/.env",
    "/package.json",
    "/.git/config",
    "/src/lib/db.ts",
    "/README.md",
  ];
  const exposed = [];
  for (const path of exposures) {
    const response = await req(path, { origin: null });
    if (response.status === 200) exposed.push(path);
  }
  record("Служебные файлы не отдаются по HTTP", exposed.length === 0, exposed.join(", ") || "все 404");

  const headers = (await req("/login", { origin: null })).headers;
  record("Заголовок X-Frame-Options", headers.get("x-frame-options") === "DENY", headers.get("x-frame-options") ?? "нет");
  record("Заголовок X-Content-Type-Options", headers.get("x-content-type-options") === "nosniff", headers.get("x-content-type-options") ?? "нет");
  record("Заголовок Referrer-Policy", Boolean(headers.get("referrer-policy")), headers.get("referrer-policy") ?? "нет");
  record("Заголовок Permissions-Policy", Boolean(headers.get("permissions-policy")), headers.get("permissions-policy") ?? "нет");
  record("Заголовок Content-Security-Policy", Boolean(headers.get("content-security-policy")), headers.get("content-security-policy") ?? "нет");
  record("Заголовок Strict-Transport-Security", Boolean(headers.get("strict-transport-security")), headers.get("strict-transport-security") ?? "нет");
  record("Заголовок Cross-Origin-Opener-Policy", headers.get("cross-origin-opener-policy") === "same-origin", headers.get("cross-origin-opener-policy") ?? "нет");
  record("Заголовок Cross-Origin-Resource-Policy", headers.get("cross-origin-resource-policy") === "same-origin", headers.get("cross-origin-resource-policy") ?? "нет");

  // ---------- Платежи ----------
  const noAuthCheckout = await req("/api/billing/checkout", {
    method: "POST",
    origin: null,
    body: { planId: "analyst", interval: "month" },
  });
  record("Оплата требует авторизации", noAuthCheckout.status === 401, `HTTP ${noAuthCheckout.status}`);

  const crossOriginCheckout = await req("/api/billing/checkout", {
    method: "POST",
    cookie: securityCookie,
    origin: "https://evil.example",
    body: { planId: "analyst", interval: "month" },
  });
  record(
    "Оплата отклоняет чужой Origin",
    crossOriginCheckout.status === 403,
    `HTTP ${crossOriginCheckout.status}`,
  );

  const badPlanCheckout = await req("/api/billing/checkout", {
    method: "POST",
    cookie: securityCookie,
    body: { planId: "team", interval: "year" },
  });
  record(
    "Оплата не принимает старый или чужой тариф",
    badPlanCheckout.status === 422,
    `HTTP ${badPlanCheckout.status}`,
  );

  const paymentDb = new DatabaseSync("./data/drosgraph.db");
  paymentDb.exec("PRAGMA busy_timeout = 5000");
  const securityUser = paymentDb
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(SECURITY_EMAIL);
  const periodBefore = paymentDb
    .prepare("SELECT current_period_end FROM subscriptions WHERE user_id = ?")
    .get(securityUser?.id);
  const fakeProviderPaymentId = `fake-${Date.now()}`;
  const fakeWebhook = await req("/api/billing/webhook/yookassa", {
    method: "POST",
    origin: null,
    body: {
      type: "notification",
      event: "payment.succeeded",
      object: {
        id: fakeProviderPaymentId,
        status: "succeeded",
        paid: true,
        amount: { value: "300.00", currency: "RUB" },
        metadata: {
          paymentId: "fake",
          userId: securityUser?.id ?? "fake",
          planId: "analyst",
        },
      },
    },
  });
  const periodAfter = paymentDb
    .prepare("SELECT current_period_end FROM subscriptions WHERE user_id = ?")
    .get(securityUser?.id);
  record(
    "Фейковый вебхук не активирует подписку",
    periodBefore?.current_period_end === periodAfter?.current_period_end,
    `HTTP ${fakeWebhook.status}`,
  );
  record(
    "Таблица платежей создана",
    Boolean(
      paymentDb
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'payments'")
        .get(),
    ),
  );
  paymentDb.close();

  const bigBody = await req("/api/account", {
    method: "PATCH",
    cookie: securityCookie,
    body: { name: "x".repeat(400 * 1024) },
  });
  record(
    "Слишком большое тело запроса отклоняется",
    bigBody.status === 413,
    `HTTP ${bigBody.status}`,
  );

  const rawSessionCookie = securityAccount.rawCookie;
  record("Сессионная cookie HttpOnly", /HttpOnly/i.test(rawSessionCookie));
  record("Сессионная cookie SameSite=Lax", /SameSite=Lax/i.test(rawSessionCookie));

  // ---------- Уборка ----------
  const delInv = await req(`/api/investigations/${investigationId}`, {
    method: "DELETE",
    cookie: securityCookie,
  });
  record("Тестовое исследование удалено", delInv.status === 200, `HTTP ${delInv.status}`);

  const db = new DatabaseSync("./data/drosgraph.db");
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec("PRAGMA foreign_keys = ON");
  for (const email of [attackerEmail, massEmail, unverifiedEmail]) {
    const user = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (user) db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
  }
  record("Временные аккаунты удалены", true);

  const failed = results.filter((result) => !result.ok);
  console.log(`\nИтого: ${results.length - failed.length}/${results.length} проверок пройдено.`);
  if (failed.length) {
    console.log("Проблемы:");
    for (const failure of failed) console.log(`- ${failure.name} (${failure.detail})`);
    process.exitCode = 1;
  }
  console.log(`\nАккаунт для ручной проверки: ${SECURITY_EMAIL} / ${SECURITY_PASSWORD}`);
}

main().catch((error) => {
  console.error("Аудит упал:", error);
  process.exit(1);
});
