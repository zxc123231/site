"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Plus, Sparkles } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const COLORS = ["#a78bfa", "#22d3ee", "#a3e635", "#fbbf24", "#f472b6", "#94a3b8"];

export function NewInvestigationButton({
  className,
  children,
  autoOpen = false,
  variant = "brand",
  controlledOpen,
  onOpenChange,
}: {
  className?: string;
  children?: React.ReactNode;
  autoOpen?: boolean;
  variant?: "brand" | "primary" | "ghost" | "subtle";
  controlledOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (value: boolean) => {
    setInternalOpen(value);
    onOpenChange?.(value);
  };
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (autoOpen) setOpen(true);
  }, [autoOpen]);

  function reset() {
    setName("");
    setDescription("");
    setColor(COLORS[0]);
    setError(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError("Название должно быть не короче 2 символов.");
      return;
    }
    setPending(true);
    try {
      const data = await api<{ investigation: { id: string } }>("/api/investigations", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          color,
        }),
      });
      toast({ title: "Исследование создано", description: "Добавьте первую заметку." });
      setOpen(false);
      reset();
      router.push(`/investigations/${data.investigation.id}`);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Не удалось создать исследование.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          !children &&
            variant === "brand" &&
            "btn btn-brand",
          !children && variant === "primary" && "btn btn-primary",
          !children && variant === "ghost" && "btn btn-ghost",
          !children && variant === "subtle" && "btn btn-subtle",
          className,
        )}
      >
        {children ?? (
          <>
            <Plus className="h-4 w-4" />
            Новое исследование
          </>
        )}
      </button>

      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          setError(null);
        }}
        title="Новое исследование"
        description="Дайте проекту понятное имя. Всё остальное можно изменить позже."
      >
        <form onSubmit={submit} className="p-5">
          <div>
            <label htmlFor="investigation-name" className="label">
              Название
            </label>
            <input
              id="investigation-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Например: Проверка контрагента «Меридиан»"
              maxLength={100}
              autoFocus
              required
            />
          </div>

          <div className="mt-4">
            <label htmlFor="investigation-description" className="label">
              Описание <span className="font-normal text-faint">— необязательно</span>
            </label>
            <textarea
              id="investigation-description"
              className="textarea min-h-24"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Цель, объект, рамки исследования…"
              maxLength={2000}
            />
          </div>

          <div className="mt-4">
            <span className="label">Цвет проекта</span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setColor(option)}
                  className={cn(
                    "h-8 w-8 rounded-lg border-2 transition",
                    color === option
                      ? "scale-105 border-white/70"
                      : "border-transparent opacity-70 hover:opacity-100",
                  )}
                  style={{ backgroundColor: option }}
                  aria-label={`Выбрать цвет ${option}`}
                  aria-pressed={color === option}
                />
              ))}
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2 rounded-lg border border-brand/15 bg-brand/[0.04] px-3 py-2.5 text-[11px] leading-5 text-muted">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
            Создастся пустое исследование. Заметки, сущности и связи добавляются внутри.
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] text-rose">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Отмена
            </button>
            <button type="submit" className="btn btn-brand" disabled={pending}>
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Создать
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
