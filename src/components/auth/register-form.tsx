"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

function passwordScore(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-zА-Яа-яЁё]/.test(password) && /\d/.test(password)) score += 1;
  if (/[^A-Za-zА-Яа-яЁё0-9]/.test(password)) score += 1;
  return score;
}

export function RegisterForm({
  planName,
  redirectTo,
}: {
  planName?: string;
  redirectTo: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const score = useMemo(() => passwordScore(password), [password]);
  const strengthLabel = ["очень слабый", "слабый", "средний", "хороший", "сильный"][score];

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Укажите имя — минимум 2 символа.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Укажите корректный email.");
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
    if (!accepted) {
      setError("Нужно принять условия и правила этики.");
      return;
    }

    setPending(true);
    try {
      const data = await api<{
        requiresVerification?: boolean;
        email?: string;
        mailFailed?: boolean;
      }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email,
          password,
          acceptTerms: true,
        }),
      });
      if (data.requiresVerification) {
        const query = new URLSearchParams({ email: data.email ?? email });
        if (data.mailFailed) query.set("sent", "0");
        router.push(`/verify?${query.toString()}`);
      } else {
        router.push(redirectTo);
      }
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Не удалось создать аккаунт. Попробуйте ещё раз.",
      );
      setPending(false);
    }
  }

  return (
    <div>
      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-[10px] text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-soft" />
        7 дней бесплатно · без карты
      </div>

      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-ink">
        Создать аккаунт
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Рабочее пространство для законных OSINT-исследований.
      </p>

      {planName && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-brand/20 bg-brand/[0.06] px-3 py-2.5 text-[12px] text-brand-soft">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          Выбран тариф «{planName}». Активируете после регистрации — сейчас начнётся
          бесплатный период.
        </div>
      )}

      <form onSubmit={register} className="mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="name">
            Имя
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              id="name"
              name="name"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Как к вам обращаться"
              className="input pl-9"
            />
          </div>
        </div>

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
          <label className="label" htmlFor="password">
            Пароль
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Минимум 8 символов, буквы и цифры"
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
          {password.length > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={cn(
                      "h-1 flex-1 rounded-full transition",
                      index < score
                        ? score <= 1
                          ? "bg-rose"
                          : score === 2
                            ? "bg-amber"
                            : "bg-emerald"
                        : "bg-line",
                    )}
                  />
                ))}
              </div>
              <span className="text-[10px] text-faint">{strengthLabel}</span>
            </div>
          )}
        </div>

        <div>
          <label className="label" htmlFor="confirm">
            Повторите пароль
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              id="confirm"
              name="confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Ещё раз"
              className="input pl-9"
            />
            {confirm.length > 0 && confirm === password && (
              <Check className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald" />
            )}
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-panel/40 p-3 text-[11.5px] leading-5 text-muted">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#a78bfa]"
          />
          <span>
            Я принимаю{" "}
            <Link
              href="/legal/terms"
              target="_blank"
              className="text-brand-soft underline decoration-brand/30 underline-offset-2"
            >
              условия использования
            </Link>{" "}
            и{" "}
            <Link
              href="/legal/ethics"
              target="_blank"
              className="text-brand-soft underline decoration-brand/30 underline-offset-2"
            >
              правила этики
            </Link>
            . Обязуюсь работать только с открытыми источниками и законными методами.
          </span>
        </label>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] leading-5 text-rose">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}
          {pending ? "Создаём аккаунт…" : "Создать аккаунт"}
        </button>
      </form>

      <p className="mt-6 text-center text-[12px] text-muted">
        Уже есть аккаунт?{" "}
        <Link href="/login" className="font-medium text-brand-soft transition hover:text-white">
          Войти
        </Link>
      </p>
    </div>
  );
}
