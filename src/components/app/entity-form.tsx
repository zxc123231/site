"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { EntityIcon } from "@/components/app/entity-icon";
import { api, ApiClientError } from "@/lib/api-client";
import { ENTITY_META, ENTITY_TYPES, RISK_META, STATUS_META } from "@/lib/entity-meta";
import type { Entity, EntityRisk, EntityStatus, EntityType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AttributeRow {
  key: string;
  value: string;
}

export function EntityForm({
  open,
  onClose,
  investigationId,
  entity,
  noteId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  investigationId: string;
  entity?: Entity | null;
  noteId?: string;
  onSaved: (entity: Entity) => void;
}) {
  const editing = Boolean(entity);
  const [type, setType] = useState<EntityType>("domain");
  const [name, setName] = useState("");
  const [aliases, setAliases] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<EntityStatus>("unverified");
  const [risk, setRisk] = useState<EntityRisk>("low");
  const [attributes, setAttributes] = useState<AttributeRow[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (entity) {
      setType(entity.type);
      setName(entity.name);
      setAliases(entity.aliases.join(", "));
      setDescription(entity.description);
      setStatus(entity.status);
      setRisk(entity.risk);
      setAttributes(
        Object.entries(entity.attributes).map(([key, value]) => ({ key, value })),
      );
    } else {
      setType("domain");
      setName("");
      setAliases("");
      setDescription("");
      setStatus("unverified");
      setRisk("low");
      setAttributes([]);
    }
  }, [open, entity]);

  function updateAttribute(index: number, field: "key" | "value", value: string) {
    setAttributes((current) =>
      current.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Укажите название сущности.");
      return;
    }
    const attributeMap: Record<string, string> = {};
    for (const row of attributes) {
      const key = row.key.trim();
      if (key) attributeMap[key] = row.value.trim();
    }
    const payload = {
      type,
      name: name.trim(),
      aliases: aliases
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
      description: description.trim(),
      status,
      risk,
      attributes: attributeMap,
    };
    setPending(true);
    try {
      const data = editing
        ? await api<{ entity: Entity }>(`/api/entities/${entity!.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await api<{ entity: Entity }>("/api/entities", {
            method: "POST",
            body: JSON.stringify({ ...payload, investigationId, noteId }),
          });
      onSaved(data.entity);
      onClose();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : "Не удалось сохранить сущность.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Редактировать сущность" : "Новая сущность"}
      description="Объект исследования: домен, персона, организация, IP, email и другое."
      className="max-w-xl"
    >
      <form onSubmit={submit} className="max-h-[70vh] overflow-y-auto p-5">
        <div>
          <span className="label">Тип</span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {ENTITY_TYPES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setType(option)}
                className={cn(
                  "flex min-h-11 items-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] transition sm:min-h-0 sm:py-1.5 sm:text-[10.5px]",
                  type === option
                    ? "border-brand/40 bg-brand/[0.08] text-ink"
                    : "border-line bg-white/[0.02] text-muted hover:border-[#2c3446]",
                )}
                aria-pressed={type === option}
              >
                <EntityIcon type={option} className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{ENTITY_META[option].label}</span>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-faint">{ENTITY_META[type].hint}</p>
        </div>

        <div className="mt-4">
          <label htmlFor="entity-name" className="label">
            Название / значение
          </label>
          <input
            id="entity-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={type === "domain" ? "example.com" : "Название объекта"}
            maxLength={240}
            autoFocus
            required
          />
        </div>

        <div className="mt-4">
          <label htmlFor="entity-aliases" className="label">
            Псевдонимы <span className="font-normal text-faint">— через запятую</span>
          </label>
          <input
            id="entity-aliases"
            className="input"
            value={aliases}
            onChange={(event) => setAliases(event.target.value)}
            placeholder="Альтернативные имена, варианты написания"
          />
        </div>

        <div className="mt-4">
          <label htmlFor="entity-description" className="label">
            Описание
          </label>
          <textarea
            id="entity-description"
            className="textarea min-h-20"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Что известно, источник, дата среза…"
            maxLength={4000}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="entity-status" className="label">
              Статус проверки
            </label>
            <select
              id="entity-status"
              className="select"
              value={status}
              onChange={(event) => setStatus(event.target.value as EntityStatus)}
            >
              {(Object.keys(STATUS_META) as EntityStatus[]).map((option) => (
                <option key={option} value={option}>
                  {STATUS_META[option].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="entity-risk" className="label">
              Уровень риска
            </label>
            <select
              id="entity-risk"
              className="select"
              value={risk}
              onChange={(event) => setRisk(event.target.value as EntityRisk)}
            >
              {(Object.keys(RISK_META) as EntityRisk[]).map((option) => (
                <option key={option} value={option}>
                  {RISK_META[option].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="label mb-0">Атрибуты</span>
            <button
              type="button"
              onClick={() => setAttributes((current) => [...current, { key: "", value: "" }])}
              className="btn btn-subtle btn-xs"
            >
              <Plus className="h-3 w-3" /> Добавить
            </button>
          </div>
          <div className="mt-2 space-y-2">
            {attributes.length === 0 && (
              <p className="text-[10.5px] text-faint">
                Например: регистратор, NS, ASN, платформа, ссылка на источник.
              </p>
            )}
            {attributes.map((row, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  className="input h-11 flex-[0.8] text-[16px] sm:h-9 sm:text-[12px]"
                  value={row.key}
                  onChange={(event) => updateAttribute(index, "key", event.target.value)}
                  placeholder="Ключ"
                  maxLength={60}
                />
                <input
                  className="input h-11 flex-1 text-[16px] sm:h-9 sm:text-[12px]"
                  value={row.value}
                  onChange={(event) => updateAttribute(index, "value", event.target.value)}
                  placeholder="Значение"
                  maxLength={1000}
                />
                <button
                  type="button"
                  onClick={() =>
                    setAttributes((current) => current.filter((_, i) => i !== index))
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-faint transition hover:bg-rose/10 hover:text-rose"
                  aria-label="Удалить атрибут"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] text-rose">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 flex gap-2 border-t border-line bg-[#0c0f16] px-5 py-3">
          <button type="button" className="btn btn-ghost flex-1 sm:flex-none" onClick={onClose} disabled={pending}>
            Отмена
          </button>
          <button type="submit" className="btn btn-brand flex-1 sm:flex-none" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {editing ? "Сохранить" : "Создать"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
