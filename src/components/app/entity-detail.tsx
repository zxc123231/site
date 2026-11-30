"use client";

import {
  ArrowUpRight,
  FileText,
  Link2,
  PencilLine,
  Radar,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { EntityIcon } from "@/components/app/entity-icon";
import {
  CONFIDENCE_META,
  ENTITY_META,
  RISK_META,
  STATUS_META,
} from "@/lib/entity-meta";
import type { Entity, Note, Relation } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

export function EntityDetail({
  entity,
  entities,
  notes,
  relations,
  readOnly,
  onClose,
  onEdit,
  onDelete,
  onOpenNote,
  onLookup,
  onCreateRelation,
  onDeleteRelation,
}: {
  entity: Entity;
  entities: Entity[];
  notes: Note[];
  relations: Relation[];
  readOnly?: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenNote: (noteId: string) => void;
  onLookup: (entity: Entity) => void;
  onCreateRelation: (entity: Entity) => void;
  onDeleteRelation: (relationId: string) => void;
}) {
  const meta = ENTITY_META[entity.type];
  const relatedNotes = notes.filter((note) => note.entityIds.includes(entity.id));
  const relatedRelations = relations.filter(
    (relation) => relation.sourceId === entity.id || relation.targetId === entity.id,
  );
  const nameOf = (id: string) => entities.find((item) => item.id === id)?.name ?? "—";
  const canLookup = entity.type === "domain" || entity.type === "ip";
  const attributeEntries = Object.entries(entity.attributes);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0a0d14]">
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white/[0.02]"
            style={{ borderColor: `${meta.color}33` }}
          >
            <EntityIcon type={entity.type} className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">{entity.name}</p>
            <p className="text-[10px] text-faint">{meta.label}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="btn btn-subtle h-7 w-7 shrink-0 p-0"
          aria-label="Закрыть карточку"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="app-scroll min-h-0 flex-1 px-4 py-4">
        <div className="flex flex-wrap gap-1.5">
          <span
            className="badge"
            style={{ color: STATUS_META[entity.status].color, borderColor: `${STATUS_META[entity.status].color}33` }}
          >
            {STATUS_META[entity.status].label}
          </span>
          <span
            className="badge"
            style={{ color: RISK_META[entity.risk].color, borderColor: `${RISK_META[entity.risk].color}33` }}
          >
            <ShieldAlert className="h-3 w-3" />
            риск: {RISK_META[entity.risk].label.toLowerCase()}
          </span>
        </div>

        {entity.aliases.length > 0 && (
          <div className="mt-3">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
              Псевдонимы
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {entity.aliases.map((alias) => (
                <span key={alias} className="rounded-md border border-line bg-white/[0.02] px-2 py-0.5 font-mono text-[10px] text-muted">
                  {alias}
                </span>
              ))}
            </div>
          </div>
        )}

        {entity.description && (
          <p className="mt-3 text-[12px] leading-5 text-muted">{entity.description}</p>
        )}

        {attributeEntries.length > 0 && (
          <div className="mt-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
              Атрибуты
            </p>
            <div className="mt-2 overflow-hidden rounded-lg border border-line">
              {attributeEntries.map(([key, value], index) => (
                <div
                  key={key}
                  className={cn(
                    "flex items-start justify-between gap-3 px-3 py-2 text-[11px]",
                    index > 0 && "border-t border-line-soft",
                  )}
                >
                  <span className="shrink-0 text-faint">{key}</span>
                  <span className="break-all text-right font-mono text-[10.5px] text-ink/90">
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {relatedRelations.length > 0 && (
          <div className="mt-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
              Связи · {relatedRelations.length}
            </p>
            <div className="mt-2 space-y-1.5">
              {relatedRelations.map((relation) => {
                const outgoing = relation.sourceId === entity.id;
                const otherId = outgoing ? relation.targetId : relation.sourceId;
                return (
                  <div
                    key={relation.id}
                    className="flex items-center gap-2 rounded-lg border border-line bg-white/[0.02] px-2.5 py-2 text-[11px]"
                  >
                    <Link2 className="h-3 w-3 shrink-0 text-faint" />
                    <span className="min-w-0 flex-1 truncate text-muted">
                      <span className="text-faint">{outgoing ? "→" : "←"}</span>{" "}
                      <span className="text-ink/90">{relation.label}</span>{" "}
                      <span className="text-faint">·</span> {nameOf(otherId)}
                    </span>
                    <span
                      className="shrink-0 font-mono text-[9px]"
                      style={{ color: CONFIDENCE_META[relation.confidence].color }}
                    >
                      {CONFIDENCE_META[relation.confidence].label.toLowerCase()}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => onDeleteRelation(relation.id)}
                        className="shrink-0 rounded p-0.5 text-faint transition hover:text-rose"
                        title="Удалить связь"
                        aria-label="Удалить связь"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {relatedNotes.length > 0 && (
          <div className="mt-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
              Упоминается в заметках · {relatedNotes.length}
            </p>
            <div className="mt-2 space-y-1">
              {relatedNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onOpenNote(note.id)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] text-muted transition hover:bg-white/[0.04] hover:text-ink"
                >
                  <FileText className="h-3 w-3 shrink-0 text-faint" />
                  <span className="truncate">{note.title}</span>
                  <ArrowUpRight className="ml-auto h-3 w-3 shrink-0 text-faint" />
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-4 text-[9.5px] text-faint">
          Создано {formatDateTime(entity.createdAt)} · обновлено {formatDateTime(entity.updatedAt)}
        </p>
      </div>

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
          {canLookup && (
            <button type="button" onClick={() => onLookup(entity)} className="btn btn-ghost btn-xs">
              <Radar className="h-3 w-3" /> Проверить
            </button>
          )}
          <button type="button" onClick={() => onCreateRelation(entity)} className="btn btn-ghost btn-xs">
            <Link2 className="h-3 w-3" /> Связь
          </button>
          <button type="button" onClick={onEdit} className="btn btn-ghost btn-xs">
            <PencilLine className="h-3 w-3" /> Изменить
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="btn btn-danger btn-xs ml-auto"
          >
            <Trash2 className="h-3 w-3" /> Удалить
          </button>
        </div>
      )}
    </div>
  );
}
