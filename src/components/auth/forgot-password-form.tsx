"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Inbox,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";

function scorePassword(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-zА-Яа-яЁё]/.test(password) && /\d/.test(password)) score += 1;
  if (/[^A-Za-zА-Яа-яЁё0-9]/.test(password)) score += 1;
  return score;
}

export function ForgotPasswordForm({ initialEmail = "" }: { initialEmail?: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const score = scorePassword(password);

  async function requestCode(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setError(null);
    setNotice(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Укажите корректный email.");
      return;
    }
    setPending(true);
    try {
      const data = await api<{ ok: boolean; devCode?: string; mailFailed?: boolean }>(
        "/api/auth/forgot",
        { method: "POST", body: JSON.stringify({ email }) },
      );
      setDevCode(data.devCode ?? null);
      setStep("reset");
      setNotice(
        data.mailFailed
          ? "Письмо не удалось отправить автоматически. Попробуйте ещё раз или проверьте настройки почты."
          : "Если аккаунт с такой почтой существует, мы отправили код сброса пароля.",
      );
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Не удалось отправить письмо. Попробуйте ещё раз.",
      );
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      const data = await api<{ ok: boolean; devCode?: string; mailFailed?: boolean }>(
        "/api/auth/forgot",
        { method: "POST", body: JSON.stringify({ email }) },
      );
      setDevCode(data.devCode ?? null);
      setNotice(
        data.mailFailed
          ? "Письмо не удалось отправить. Проверьте настройки почты."
          : "Код отправлен повторно. Проверьте почту.",
      );
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : "Не удалось отправить письмо.",
      );
    } finally {
      setResending(false);
    }
  }

  async function reset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Введите 6 цифр из письма.");
      return;
    }
    if (password.length < 8) {
      setError("Пароль должен содержать минимум 8 символов.");
      return;
    }
    if (!/[A-Za-zА-Яа-яЁё]/.test(password) || !/\d/.test(password)) {
      setError("Добавьте в пароль хотя бы одну букву и одну цифру.");
      return;
    }
    if (password !== confirm) {
      setError("Пароли не совпадают.");
      return;
    }
    setPending(true);
    try {
      await api("/api/auth/reset", {
        method: "POST",
        body: JSON.stringify({ email, code: code.trim(), password }),
      });
      router.push("/dashboard?welcome=1");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Не удалось сменить пароль. Попробуйте ещё раз.",
      );
      setPending(false);
    }
  }

  return (
    <div>
      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-[10px] text-muted">
        <KeyRound className="h-3 w-3 text-brand" />
        Восстановление доступа
      </div>

      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-ink">
        {step === "request" ? "Забыли пароль?" : "Новый пароль"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        {step === "request"
          ? "Укажите почту аккаунта — мы отправим код для сброса пароля."
          : "Введите код из письма и придумайте новый пароль. После сброса вы войдёте автоматически."}
      </p>

      {step === "request" ? (
        <form onSubmit={requestCode} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="forgot-email">
              Почта
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="analyst@example.com"
                className="input pl-9"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] leading-5 text-rose">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary w-full" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {pending ? "Отправляем…" : "Отправить код"}
          </button>
        </form>
      ) : (
        <>
          <form onSubmit={reset} className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="reset-email">
                Почта
              </label>
              <input
                id="reset-email"
                type="email"
                className="input"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div>
              <label className="label" htmlFor="reset-code">
                Код из письма
              </label>
              <input
                id="reset-code"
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

            <div>
              <label className="label" htmlFor="reset-password">
                Новый пароль
              </label>
              <div className="relative">
                <input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  className="input pr-10"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Минимум 8 символов, буквы и цифры"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-faint transition hover:bg-white/[0.04] hover:text-ink"
                  aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password.length > 0 && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex flex-1 gap-1">
                    {[0, 1, 2, 3].map((index) => (
                      <span
                        key={index}
                        className={
                          "h-1 flex-1 rounded-full transition " +
                          (index < score
                            ? score <= 1
                              ? "bg-rose"
                              : score === 2
                                ? "bg-amber"
                                : "bg-emerald"
                            : "bg-line")
                        }
                      />
                    ))}
                  </div>
                  <span className="text-[10px] text-faint">
                    {["очень слабый", "слабый", "средний", "хороший", "сильный"][score]}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="label" htmlFor="reset-confirm">
                Повторите пароль
              </label>
              <input
                id="reset-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className="input"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Ещё раз"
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
              {pending ? "Сохраняем…" : "Сменить пароль и войти"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => void resend()}
            disabled={resending || !email}
            className="btn btn-ghost mt-3 w-full"
          >
            {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Отправить код повторно
          </button>

          <button
            type="button"
            onClick={() => {
              setStep("request");
              setError(null);
              setNotice(null);
              setCode("");
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 text-[11px] text-faint transition hover:text-muted"
          >
            <ArrowLeft className="h-3 w-3" />
            Указать другую почту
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
        </>
      )}

      <p className="mt-6 text-center text-[12px] text-muted">
        Вспомнили пароль?{" "}
        <Link href="/login" className="font-medium text-brand-soft transition hover:text-white">
          Войти
        </Link>
      </p>
    </div>
  );
}
