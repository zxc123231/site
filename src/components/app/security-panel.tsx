"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  History,
  Loader2,
  LogOut,
  MonitorSmartphone,
  ShieldCheck,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { api, ApiClientError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";

interface SessionItem {
  id: string;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

interface EventItem {
  id: string;
  type: string;
  createdAt: string;
  meta: Record<string, unknown> | null;
}

const EVENT_LABELS: Record<string, string> = {
  register: "Регистрация",
  email_verified: "Почта подтверждена",
  verification_resent: "Код отправлен повторно",
  login_success: "Вход выполнен",
  login_failed: "Неудачная попытка входа",
  logout: "Выход из аккаунта",
  password_changed: "Пароль изменён",
  password_reset_requested: "Запрошен сброс пароля",
  password_reset: "Пароль сброшен по коду",
  session_revoked: "Сессия завершена",
  sessions_revoked: "Завершены другие сессии",
};

function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Неизвестное устройство";
  const ua = userAgent;
  let browser = "Браузер";
  if (/Edg\//.test(ua)) browser = "Edge";
  else if (/OPR\//.test(ua)) browser = "Opera";
  else if (/Chrome\//.test(ua)) browser = "Chrome";
  else if (/Firefox\//.test(ua)) browser = "Firefox";
  else if (/Safari\//.test(ua)) browser = "Safari";
  let os = "";
  if (/Windows/.test(ua)) os = "Windows";
  else if (/Android/.test(ua)) os = "Android";
  else if (/iPhone|iPad/.test(ua)) os = "iOS";
  else if (/Mac OS X/.test(ua)) os = "macOS";
  else if (/Linux/.test(ua)) os = "Linux";
  return os ? `${browser} · ${os}` : browser;
}

export function SecurityPanel() {
  const router = useRouter();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [sessionData, eventData] = await Promise.all([
        api<{ sessions: SessionItem[] }>("/api/account/sessions"),
        api<{ events: EventItem[] }>("/api/account/security-events"),
      ]);
      setSessions(sessionData.sessions);
      setEvents(eventData.events);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Не удалось загрузить данные безопасности.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function revokeSession(id: string) {
    setBusy(id);
    try {
      const data = await api<{ ok: boolean; loggedOut: boolean }>(
        `/api/account/sessions/${id}`,
        { method: "DELETE" },
      );
      if (data.loggedOut) {
        router.push("/login");
        router.refresh();
        return;
      }
      toast({ title: "Сессия завершена" });
      await load();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Не удалось завершить сессию.");
    } finally {
      setBusy(null);
    }
  }

  async function revokeOthers() {
    setBusy("others");
    try {
      const data = await api<{ ok: boolean; revoked: number }>(
        "/api/account/sessions/revoke-others",
        { method: "POST" },
      );
      toast({ title: `Завершено сессий: ${data.revoked}` });
      await load();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Не удалось завершить другие сессии.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-5 space-y-5">
      <section className="rounded-2xl border border-line bg-panel p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            <MonitorSmartphone className="h-4 w-4 text-brand" /> Активные сессии
          </h2>
          <button
            type="button"
            onClick={revokeOthers}
            disabled={busy !== null || loading}
            className="btn btn-ghost btn-xs"
          >
            {busy === "others" ? <Loader2 className="h-3 w-3 animate-spin" /> : <LogOut className="h-3 w-3" />}
            Завершить другие
          </button>
        </div>
        <p className="mt-1 text-[11.5px] text-faint">
          Устройства, на которых выполнен вход. Завершите незнакомые сессии.
        </p>

        {loading ? (
          <div className="mt-4 flex items-center gap-2 text-[12px] text-faint">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Загрузка…
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-line-soft bg-panel/60 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-ink">
                    {deviceLabel(session.userAgent)}
                    {session.current && (
                      <span className="ml-2 rounded border border-brand/30 bg-brand/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-brand-soft">
                        это устройство
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[10px] text-faint">
                    Вход: {formatDateTime(session.createdAt)} · до {formatDateTime(session.expiresAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => revokeSession(session.id)}
                  disabled={busy !== null}
                  className="btn btn-danger btn-xs shrink-0"
                  title={session.current ? "Выйти на этом устройстве" : "Завершить сессию"}
                >
                  {busy === session.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <LogOut className="h-3 w-3" />}
                  {session.current ? "Выйти" : "Завершить"}
                </button>
              </li>
            ))}
            {sessions.length === 0 && (
              <li className="text-[12px] text-faint">Активных сессий нет.</li>
            )}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
          <History className="h-4 w-4 text-brand" /> Журнал безопасности
        </h2>
        <p className="mt-1 text-[11.5px] text-faint">
          Последние события входа и изменений аккаунта. IP хранится только в виде хеша.
        </p>
        {loading ? (
          <div className="mt-4 flex items-center gap-2 text-[12px] text-faint">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Загрузка…
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line-soft">
            {events.map((event) => (
              <li key={event.id} className="flex items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-2 text-[12px] text-muted">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-faint" />
                  {EVENT_LABELS[event.type] ?? event.type}
                  {event.meta?.demo === true && (
                    <span className="text-[10px] text-faint">(демо)</span>
                  )}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-faint">
                  {formatDateTime(event.createdAt)}
                </span>
              </li>
            ))}
            {events.length === 0 && (
              <li className="py-2 text-[12px] text-faint">Событий пока нет.</li>
            )}
          </ul>
        )}
      </section>

      {error && (
        <p className="flex items-center gap-1.5 text-[12px] text-rose">
          <AlertCircle className="h-3.5 w-3.5" /> {error}
        </p>
      )}
    </div>
  );
}
