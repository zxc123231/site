"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Inbox,
  Loader2,
  MailCheck,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export function VerifyForm({
  initialEmail,
  initialCode,
  mailFailed = false,
}: {
  initialEmail: string;
  initialCode?: string;
  mailFailed?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState(initialCode ?? "");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [alreadyVerified, setAlreadyVerified] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!email) return;
    try {
      const data = await api<{ verified: boolean; devCode?: string }>(
        `/api/auth/verify?email=${encodeURIComponent(email)}`,
      );
      if (data.verified) {
        setAlreadyVerified(true);
        return;
      }
      setDevCode(data.devCode ?? null);
    } catch {
      // молча: покажем ошибку при отправке
    }
  }, [email]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Введите 6 цифр из письма.");
      return;
    }
    setPending(true);
    try {
      await api("/api/auth/verify", {
        method: "POST",
        body: JSON.stringify({ email, code: code.trim() }),
      });
      router.push("/dashboard?welcome=1");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : "Не удалось подтвердить почту.",
      );
      setPending(false);
    }
  }

  async function resend() {
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      const data = await api<{ ok: boolean; alreadyVerified?: boolean; devCode?: string }>(
        "/api/auth/resend",
        { method: "POST", body: JSON.stringify({ email }) },
      );
      if (data.alreadyVerified) {
        setAlreadyVerified(true);
        return;
      }
      setDevCode(data.devCode ?? null);
      setNotice("Письмо отправлено повторно. Проверьте почту.");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Не удалось отправить письмо.");
    } finally {
      setResending(false);
    }
  }

  if (alreadyVerified) {
    return (
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-[10px] text-muted">
          <MailCheck className="h-3 w-3 text-emerald" />
          Подтверждение почты
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-ink">
          Почта уже подтверждена
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Аккаунт{" "}
          <span className="font-mono text-ink/90">{email || "уже подтверждён"}</span> готов к
          работе. Войдите, чтобы продолжить.
        </p>
        <Link href="/login" className="btn btn-primary mt-6 w-full">
          <ArrowRight className="h-4 w-4" />
          Войти в аккаунт
        </Link>
        <p className="mt-6 text-center text-[12px] text-muted">
          Нужен другой аккаунт?{" "}
          <Link href="/register" className="font-medium text-brand-soft transition hover:text-white">
            Зарегистрироваться
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-[10px] text-muted">
        <MailCheck className="h-3 w-3 text-brand" />
        Подтверждение почты
      </div>

      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-ink">
        Проверьте почту
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Мы отправили письмо с 6-значным кодом на{" "}
        <span className="font-mono text-ink/90">{email || "вашу почту"}</span>. Введите код,
        чтобы завершить регистрацию.
      </p>

      {mailFailed && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber/20 bg-amber/[0.06] px-3 py-2.5 text-[12px] leading-5 text-amber">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Не удалось отправить письмо автоматически. Нажмите «Отправить письмо повторно» —
          аккаунт уже создан.
        </div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="verify-email">
            Почта
          </label>
          <input
            id="verify-email"
            type="email"
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="verify-code">
            Код из письма
          </label>
          <input
            id="verify-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            className="input text-center font-mono text-lg tracking-[0.5em]"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="••••••"
            maxLength={6}
            required
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] leading-5 text-rose">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}
        {notice && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald/20 bg-emerald/[0.06] px-3 py-2.5 text-[12px] leading-5 text-emerald">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {notice}
          </div>
        )}

        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {pending ? "Проверяем…" : "Подтвердить и войти"}
        </button>
      </form>

      <button
        type="button"
        onClick={() => void resend()}
        disabled={resending || !email}
        className="btn btn-ghost mt-3 w-full"
      >
        {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        Отправить письмо повторно
      </button>

      {devCode && (
        <div className="mt-5 rounded-xl border border-amber/20 bg-amber/[0.05] p-3.5">
          <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-amber">
            <Inbox className="h-3 w-3" /> демо-режим почты
          </p>
          <p className="mt-1.5 text-[11px] leading-5 text-muted">
            Реальные письма пока не отправляются. Код из «письма»:
          </p>
          <button
            type="button"
            onClick={() => setCode(devCode)}
            className="mt-2 block w-full rounded-lg border border-line bg-black/30 px-3 py-2 text-center font-mono text-lg tracking-[0.4em] text-ink transition hover:border-brand/40"
            title="Нажмите, чтобы подставить код"
          >
            {devCode}
          </button>
        </div>
      )}

      <p className="mt-6 text-center text-[12px] text-muted">
        Не та почта?{" "}
        <Link href="/register" className="font-medium text-brand-soft transition hover:text-white">
          Зарегистрироваться заново
        </Link>
      </p>
    </div>
  );
}
