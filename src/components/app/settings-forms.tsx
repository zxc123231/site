"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, KeyRound, Loader2, Save, UserRound } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { SecurityPanel } from "@/components/app/security-panel";
import { api, ApiClientError } from "@/lib/api-client";
import type { PublicUser } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function SettingsForms({ user }: { user: PublicUser }) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState(user.name);
  const [profilePending, setProfilePending] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordPending, setPasswordPending] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    if (name.trim().length < 2) {
      setProfileError("Имя должно быть не короче 2 символов.");
      return;
    }
    setProfilePending(true);
    try {
      await api("/api/account", {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim() }),
      });
      toast({ title: "Профиль обновлён" });
      router.refresh();
    } catch (caught) {
      setProfileError(caught instanceof ApiClientError ? caught.message : "Не удалось сохранить профиль.");
    } finally {
      setProfilePending(false);
    }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    if (newPassword !== confirmPassword) {
      setPasswordError("Новый пароль и подтверждение не совпадают.");
      return;
    }
    setPasswordPending(true);
    try {
      await api("/api/account/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast({ title: "Пароль изменён" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (caught) {
      setPasswordError(caught instanceof ApiClientError ? caught.message : "Не удалось изменить пароль.");
    } finally {
      setPasswordPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
        <UserRound className="h-3.5 w-3.5" /> Настройки
      </div>
      <h1 className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-ink sm:text-[30px]">
        Аккаунт
      </h1>
      <p className="mt-1.5 text-[13px] text-muted">Профиль и безопасность входа.</p>

      <div className="mt-6 rounded-xl border border-line bg-panel/60 p-4">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-faint">Почта</span>
          <span className="font-mono text-ink/90">{user.email}</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[12px]">
          <span className="text-faint">Аккаунт создан</span>
          <span className="text-muted">{formatDate(user.createdAt)}</span>
        </div>
      </div>

      {/* Профиль */}
      <form onSubmit={saveProfile} className="mt-6 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-[14px] font-semibold text-ink">Профиль</h2>
        <p className="mt-1 text-[11.5px] text-faint">Отображаемое имя в рабочем пространстве.</p>
        <label className="label mt-4" htmlFor="settings-name">Имя</label>
        <input
          id="settings-name"
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
        />
        {profileError && (
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-rose">
            <AlertCircle className="h-3.5 w-3.5" /> {profileError}
          </p>
        )}
        <div className="mt-4 flex justify-end">
          <button type="submit" className="btn btn-brand btn-sm" disabled={profilePending}>
            {profilePending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Сохранить
          </button>
        </div>
      </form>

      {/* Пароль */}
      <form onSubmit={changePassword} className="mt-5 rounded-2xl border border-line bg-panel p-5">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
          <KeyRound className="h-4 w-4 text-brand" /> Смена пароля
        </h2>
        <p className="mt-1 text-[11.5px] text-faint">Минимум 8 символов, буква и цифра.</p>
        <div className="mt-4 space-y-3">
          <div>
            <label className="label" htmlFor="current-password">Текущий пароль</label>
            <input
              id="current-password"
              type="password"
              className="input"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="new-password">Новый пароль</label>
              <input
                id="new-password"
                type="password"
                className="input"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="confirm-password">Повторите пароль</label>
              <input
                id="confirm-password"
                type="password"
                className="input"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
          </div>
        </div>
        {passwordError && (
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-rose">
            <AlertCircle className="h-3.5 w-3.5" /> {passwordError}
          </p>
        )}
        <div className="mt-4 flex justify-end">
          <button type="submit" className="btn btn-ghost btn-sm" disabled={passwordPending}>
            {passwordPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
            Изменить пароль
          </button>
        </div>
      </form>

      <SecurityPanel />
    </div>
  );
}
