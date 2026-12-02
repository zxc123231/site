"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Link2, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { api, ApiClientError } from "@/lib/api-client";
import { CONFIDENCE_META, ENTITY_META } from "@/lib/entity-meta";
import type { Entity, Relation, RelationConfidence } from "@/lib/types";

const LABEL_SUGGESTIONS = [
  "владеет",
  "связан с",
  "использует",
  "управляет",
  "зарегистрирован",
  "указан в",
  "часть",
  "контакт",
];

export function RelationForm({
  open,
  onClose,
  investigationId,
  entities,
  sourceId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  investigationId: string;
  entities: Entity[];
  sourceId?: string | null;
  onCreated: (relation: Relation) => void;
}) {
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [label, setLabel] = useState("");
  const [confidence, setConfidence] = useState<RelationConfidence>("medium");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSource(sourceId ?? entities[0]?.id ?? "");
    setTarget("");
    setLabel("");
    setConfidence("medium");
  }, [open, sourceId, entities]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!source || !target) {
      setError("Выберите обе сущности.");
      return;
    }
    if (source === target) {
      setError("Сущность не может быть связана сама с собой.");
      return;
    }
    if (!label.trim()) {
      setError("Укажите тип связи.");
      return;
    }
    setPending(true);
    try {
      const data = await api<{ relation: Relation }>("/api/relations", {
        method: "POST",
        body: JSON.stringify({
          investigationId,
          sourceId: source,
          targetId: target,
          label: label.trim(),
          confidence,
        }),
      });
      onCreated(data.relation);
      onClose();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError ? caught.message : "Не удалось создать связь.",
      );
    } finally {
      setPending(false);
    }
  }

  const options = entities.filter((entity) => entity.status !== "archived");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Новая связь"
      description="Соедините две сущности отношением — оно появится в графе."
    >
      <form onSubmit={submit} className="p-5">
        {entities.length < 2 ? (
          <p className="rounded-lg border border-amber/20 bg-amber/[0.05] px-3 py-2.5 text-[12px] text-amber">
            Нужно минимум две сущности в исследовании.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="relation-source" className="label">
                  От
                </label>
                <select
                  id="relation-source"
                  className="select"
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                >
                  {options.map((entity) => (
                    <option key={entity.id} value={entity.id}>
                      {entity.name} · {ENTITY_META[entity.type].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="relation-target" className="label">
                  К
                </label>
                <select
                  id="relation-target"
                  className="select"
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                >
                  <option value="">Выберите сущность…</option>
                  {options
                    .filter((entity) => entity.id !== source)
                    .map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.name} · {ENTITY_META[entity.type].label}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="relation-label" className="label">
                Тип связи
              </label>
              <input
                id="relation-label"
                className="input"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Например: владеет, использует, связан с"
                maxLength={80}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {LABEL_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setLabel(suggestion)}
                    className="min-h-8 rounded-md border border-line bg-white/[0.02] px-2.5 py-1 text-[11px] text-muted transition hover:border-brand/30 hover:text-ink sm:min-h-0 sm:px-2 sm:py-0.5 sm:text-[10px]"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <span className="label">Уверенность</span>
              <div className="flex gap-1.5">
                {(Object.keys(CONFIDENCE_META) as RelationConfidence[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setConfidence(option)}
                    className="min-h-11 flex-1 rounded-lg border px-2 py-2 text-[12px] transition sm:min-h-0 sm:py-1.5 sm:text-[11px]"
                    style={
                      confidence === option
                        ? { borderColor: `${CONFIDENCE_META[option].color}66`, color: CONFIDENCE_META[option].color, background: `${CONFIDENCE_META[option].color}12` }
                        : { borderColor: "var(--color-line)", color: "var(--color-muted)" }
                    }
                    aria-pressed={confidence === option}
                  >
                    {CONFIDENCE_META[option].label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] text-rose">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={pending}>
            Отмена
          </button>
          <button
            type="submit"
            className="btn btn-brand"
            disabled={pending || entities.length < 2}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            Создать связь
          </button>
        </div>
      </form>
    </Modal>
  );
}
