"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";

export function LoginForm({
  demoEnabled,
  nextPath,
}: {
  demoEnabled: boolean;
  nextPath: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState<"login" | "demo" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending("login");
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.push(nextPath);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.code === "EMAIL_UNVERIFIED") {
        router.push(`/verify?email=${encodeURIComponent(email)}`);
        return;
      }
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Не удалось войти. Попробуйте ещё раз.",
      );
      setPending(null);
    }
  }

  async function signInDemo() {
    setError(null);
    setPending("demo");
    try {
      await api("/api/auth/demo", { method: "POST" });
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Демо-режим недоступен.",
      );
      setPending(null);
    }
  }

  return (
    <div>
      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-[10px] text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-soft" />
        С возвращением
      </div>

      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-ink">
        Вход в DrosGraph
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Продолжите исследование с того места, где остановились.
      </p>

      <form onSubmit={signIn} className="mt-8 space-y-4">
        <div>
          <label className="label" htmlFor="email">
            Почта
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              id="email"
              name="email"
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

        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">
              Пароль
            </label>
            <Link
              href="/forgot-password"
              className="mb-1 text-[10px] text-faint transition hover:text-brand-soft"
            >
              Забыли пароль?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              className="input pl-9 pr-10"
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
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] leading-5 text-rose">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-primary w-full" disabled={pending !== null}>
          {pending === "login" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Lock className="h-4 w-4" />
          )}
          {pending === "login" ? "Входим…" : "Войти"}
        </button>
      </form>

      {demoEnabled && (
        <>
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-line-soft" />
            <span className="text-[10px] uppercase tracking-[0.14em] text-faint">или</span>
            <div className="h-px flex-1 bg-line-soft" />
          </div>

          <button
            type="button"
            onClick={signInDemo}
            className="btn btn-ghost w-full"
            disabled={pending !== null}
          >
            {pending === "demo" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PlayCircle className="h-4 w-4 text-brand" />
            )}
            Войти в демо-исследование
          </button>

          <div className="mt-4 rounded-xl border border-line bg-panel/60 p-3.5">
            <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
              <Sparkles className="h-3 w-3 text-brand" />
              демо-доступ
            </p>
            <button
              type="button"
              onClick={() => {
                setEmail("demo@drosgraph.local");
                setPassword("demo12345");
              }}
              className="mt-2 block w-full text-left font-mono text-[11px] leading-6 text-muted transition hover:text-ink"
            >
              <span className="text-faint">почта:</span> demo@drosgraph.local
              <br />
              <span className="text-faint">пароль:</span> demo12345
            </button>
          </div>
        </>
      )}

      <p className="mt-7 text-center text-[12px] text-muted">
        Нет аккаунта?{" "}
        <Link
          href={nextPath !== "/dashboard" ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
          className="font-medium text-brand-soft transition hover:text-white"
        >
          Создать бесплатно
        </Link>
      </p>
    </div>
  );
}
