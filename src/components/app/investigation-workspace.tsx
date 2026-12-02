"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Crosshair,
  FileText,
  GitBranch,
  Link2,
  Loader2,
  Network,
  PencilLine,
  Pin,
  Plus,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import { NoteEditor } from "@/components/app/note-editor";
import { GraphView } from "@/components/app/graph-view";
import { FrameworkView } from "@/components/app/framework-view";
import { EntityIcon } from "@/components/app/entity-icon";
import { EntityForm } from "@/components/app/entity-form";
import { EntityDetail } from "@/components/app/entity-detail";
import { RelationForm } from "@/components/app/relation-form";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, ApiClientError } from "@/lib/api-client";
import { ENTITY_META, ENTITY_TYPES, RISK_META } from "@/lib/entity-meta";
import type {
  AccessInfo,
  Entity,
  EntityType,
  FrameworkNode,
  InvestigationData,
  Note,
  Relation,
} from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

type Tab = "notes" | "entities" | "graph" | "framework";

const TABS: Array<{ id: Tab; label: string; icon: typeof FileText }> = [
  { id: "notes", label: "Заметки", icon: FileText },
  { id: "entities", label: "Сущности", icon: Network },
  { id: "graph", label: "Граф", icon: Crosshair },
  { id: "framework", label: "Фреймворк", icon: GitBranch },
];

const COLORS = ["#a78bfa", "#22d3ee", "#a3e635", "#fbbf24", "#f472b6", "#94a3b8"];

export function InvestigationWorkspace({
  initialData,
  access,
  initialTab,
  initialNote,
  initialEntity,
  initialFramework,
}: {
  initialData: InvestigationData;
  access: AccessInfo;
  initialTab?: string;
  initialNote?: string;
  initialEntity?: string;
  initialFramework?: FrameworkNode | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const readOnly = !access.hasAccess;

  const [data, setData] = useState<InvestigationData>(initialData);
  const [tab, setTab] = useState<Tab>(
    initialTab === "entities" ||
    initialTab === "graph" ||
    initialTab === "framework"
      ? initialTab
      : "notes",
  );
  const [activeNoteId, setActiveNoteId] = useState<string | null>(
    initialNote ?? null,
  );
  const [activeEntityId, setActiveEntityId] = useState<string | null>(initialEntity ?? null);

  const [noteQuery, setNoteQuery] = useState("");  const [entityQuery, setEntityQuery] = useState("");
  const [entityTypeFilter, setEntityTypeFilter] = useState<EntityType | "all">("all");

  const [entityFormOpen, setEntityFormOpen] = useState(false);
  const [editingEntity, setEditingEntity] = useState<Entity | null>(null);
  const [entityFormNoteId, setEntityFormNoteId] = useState<string | undefined>();
  const [relationOpen, setRelationOpen] = useState(false);
  const [relationSource, setRelationSource] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // На телефоне сначала показываем список заметок, на десктопе — сразу первую.
  useEffect(() => {
    if (initialNote) return;
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    setActiveNoteId((current) => current ?? initialData.notes[0]?.id ?? null);
  }, [initialNote, initialData.notes]);

  const [framework, setFramework] = useState<FrameworkNode>(
    initialFramework ?? {
      id: "root",
      label: initialData.investigation.name,
      children: [],
    },
  );
  const [fwSaveState, setFwSaveState] = useState<"saved" | "saving" | "error">("saved");
  const fwFirst = useRef(true);

  const { investigation, notes, entities, relations } = data;

  useEffect(() => {
    if (fwFirst.current) {
      fwFirst.current = false;
      return;
    }
    if (readOnly) return;
    setFwSaveState("saving");
    const timer = window.setTimeout(async () => {
      try {
        await api(`/api/investigations/${investigation.id}/framework`, {
          method: "PUT",
          body: JSON.stringify({ tree: framework }),
        });
        setFwSaveState("saved");
      } catch {
        setFwSaveState("error");
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [framework, investigation.id, readOnly]);

  const syncUrl = useCallback(
    (next: { tab?: Tab; note?: string | null; entity?: string | null }) => {
      const params = new URLSearchParams();
      const t = next.tab ?? tab;
      params.set("tab", t);
      const n = next.note !== undefined ? next.note : activeNoteId;
      const e = next.entity !== undefined ? next.entity : activeEntityId;
      if (t === "notes" && n) params.set("note", n);
      if (t === "entities" && e) params.set("entity", e);
      router.replace(`/investigations/${investigation.id}?${params.toString()}`, {
        scroll: false,
      });
    },
    [router, investigation.id, tab, activeNoteId, activeEntityId],
  );

  function switchTab(next: Tab) {
    setTab(next);
    syncUrl({ tab: next });
  }

  function openNote(noteId: string) {
    setActiveNoteId(noteId);
    setTab("notes");
    syncUrl({ tab: "notes", note: noteId, entity: null });
  }

  function openEntity(entityId: string) {
    setActiveEntityId(entityId);
    setTab("entities");
    syncUrl({ tab: "entities", entity: entityId, note: null });
  }

  const handleError = useCallback(
    (caught: unknown, fallback: string) => {
      const message = caught instanceof ApiClientError ? caught.message : fallback;
      toast({ title: "Ошибка", description: message, tone: "error" });
    },
    [toast],
  );

  /* ---------------- notes ---------------- */

  async function createNote(title?: string) {
    if (readOnly) return;
    setBusy(true);
    try {
      const res = await api<{ note: Note }>("/api/notes", {
        method: "POST",
        body: JSON.stringify({ investigationId: investigation.id, title }),
      });
      setData((current) => ({ ...current, notes: [res.note, ...current.notes] }));
      openNote(res.note.id);
      router.refresh();
    } catch (caught) {
      handleError(caught, "Не удалось создать заметку.");
    } finally {
      setBusy(false);
    }
  }

  const updateNote = useCallback((note: Note) => {
    setData((current) => ({
      ...current,
      notes: current.notes.map((item) => (item.id === note.id ? note : item)),
    }));
  }, []);

  async function deleteNote(noteId: string) {
    if (readOnly) return;
    try {
      await api(`/api/notes/${noteId}`, { method: "DELETE" });
      setData((current) => ({
        ...current,
        notes: current.notes.filter((item) => item.id !== noteId),
      }));
      if (activeNoteId === noteId) setActiveNoteId(null);
      toast({ title: "Заметка удалена" });
      router.refresh();
    } catch (caught) {
      handleError(caught, "Не удалось удалить заметку.");
    }
  }

  async function togglePin(note: Note) {
    if (readOnly) return;
    try {
      const res = await api<{ note: Note }>(`/api/notes/${note.id}`, {
        method: "PATCH",
        body: JSON.stringify({ pinned: !note.pinned }),
      });
      updateNote(res.note);
    } catch (caught) {
      handleError(caught, "Не удалось изменить заметку.");
    }
  }

  function handleWikiLink(title: string) {
    const existing = notes.find(
      (note) => note.title.toLowerCase() === title.toLowerCase(),
    );
    if (existing) {
      openNote(existing.id);
    } else {
      void createNote(title);
    }
  }

  /* ---------------- entities ---------------- */

  function openNewEntity(noteId?: string) {
    setEditingEntity(null);
    setEntityFormNoteId(noteId);
    setEntityFormOpen(true);
  }

  function handleEntitySaved(entity: Entity) {
    setData((current) => {
      const exists = current.entities.some((item) => item.id === entity.id);
      const nextEntities = exists
        ? current.entities.map((item) => (item.id === entity.id ? entity : item))
        : [...current.entities, entity];
      let nextNotes = current.notes;
      if (entityFormNoteId && !exists) {
        nextNotes = current.notes.map((note) =>
          note.id === entityFormNoteId && !note.entityIds.includes(entity.id)
            ? { ...note, entityIds: [...note.entityIds, entity.id] }
            : note,
        );
      }
      return { ...current, entities: nextEntities, notes: nextNotes };
    });
    setActiveEntityId(entity.id);
    toast({ title: editingEntity ? "Сущность обновлена" : "Сущность создана" });
    router.refresh();
  }

  async function deleteEntity(entityId: string) {
    if (readOnly) return;
    try {
      await api(`/api/entities/${entityId}`, { method: "DELETE" });
      setData((current) => ({
        ...current,
        entities: current.entities.filter((item) => item.id !== entityId),
        relations: current.relations.filter(
          (relation) => relation.sourceId !== entityId && relation.targetId !== entityId,
        ),
        notes: current.notes.map((note) => ({
          ...note,
          entityIds: note.entityIds.filter((id) => id !== entityId),
        })),
      }));
      if (activeEntityId === entityId) setActiveEntityId(null);
      toast({ title: "Сущность удалена" });
      router.refresh();
    } catch (caught) {
      handleError(caught, "Не удалось удалить сущность.");
    }
  }

  /* ---------------- relations ---------------- */

  function handleRelationCreated(relation: Relation) {
    setData((current) => ({ ...current, relations: [relation, ...current.relations] }));
    toast({ title: "Связь создана" });
    router.refresh();
  }

  async function deleteRelation(relationId: string) {
    if (readOnly) return;
    try {
      await api(`/api/relations/${relationId}`, { method: "DELETE" });
      setData((current) => ({
        ...current,
        relations: current.relations.filter((item) => item.id !== relationId),
      }));
      router.refresh();
    } catch (caught) {
      handleError(caught, "Не удалось удалить связь.");
    }
  }

  /* ---------------- derived ---------------- */

  const activeNote = notes.find((note) => note.id === activeNoteId) ?? null;
  const activeEntity = entities.find((entity) => entity.id === activeEntityId) ?? null;
  const existingTitles = useMemo(
    () => new Set(notes.map((note) => note.title.toLowerCase())),
    [notes],
  );

  const filteredNotes = useMemo(() => {
    const q = noteQuery.trim().toLowerCase();
    const list = q
      ? notes.filter(
          (note) =>
            note.title.toLowerCase().includes(q) ||
            note.content.toLowerCase().includes(q) ||
            note.folder.toLowerCase().includes(q),
        )
      : notes;
    return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notes, noteQuery]);

  const filteredEntities = useMemo(() => {
    const q = entityQuery.trim().toLowerCase();
    return entities.filter((entity) => {
      if (entityTypeFilter !== "all" && entity.type !== entityTypeFilter) return false;
      if (!q) return true;
      return (
        entity.name.toLowerCase().includes(q) ||
        entity.description.toLowerCase().includes(q) ||
        entity.aliases.some((alias) => alias.toLowerCase().includes(q))
      );
    });
  }, [entities, entityQuery, entityTypeFilter]);

  const presentTypes = useMemo(
    () => ENTITY_TYPES.filter((type) => entities.some((entity) => entity.type === type)),
    [entities],
  );

  return (
    <div className="flex h-[calc(100dvh-60px)] min-h-[440px] flex-col">
      {/* Шапка исследования */}
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: investigation.color }}
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold tracking-tight text-ink">
            {investigation.name}
          </h1>
          <p className="truncate text-[10.5px] text-faint">
            {investigation.description || "Без описания"} · обновлено{" "}
            {formatDateTime(investigation.updatedAt)}
          </p>
        </div>
        <div className="hidden items-center gap-3 font-mono text-[10px] text-faint md:flex">
          <span>{notes.length} заметок</span>
          <span>{entities.length} сущностей</span>
          <span>{relations.length} связей</span>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="btn btn-subtle h-11 w-11 shrink-0 p-0 sm:h-8 sm:w-8"
            title="Настройки исследования"
            aria-label="Настройки исследования"
          >
            <Settings2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Вкладки */}
      <div className="grid grid-cols-4 border-b border-line sm:flex sm:items-center sm:gap-1 sm:px-5">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => switchTab(item.id)}
            className={cn(
              "relative flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10.5px] font-medium transition sm:min-h-0 sm:flex-row sm:justify-start sm:gap-1.5 sm:px-3 sm:py-2.5 sm:text-[12px]",
              tab === item.id ? "text-ink" : "text-faint hover:text-muted",
            )}
            aria-pressed={tab === item.id}
          >
            <item.icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            {item.label}
            {tab === item.id && (
              <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />
            )}
          </button>
        ))}
        {readOnly && (
          <span className="ml-auto badge text-amber">режим чтения</span>
        )}
      </div>

      {/* Содержимое */}
      <div className="min-h-0 flex-1">
        {tab === "notes" && (
          <div className="flex h-full min-h-0">
            <aside
              className={cn(
                "flex w-full shrink-0 flex-col border-r border-line bg-[#080a10] lg:w-[280px]",
                activeNote && "hidden lg:flex",
              )}
            >
              <div className="flex items-center gap-2 border-b border-line p-2.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
                  <input
                    value={noteQuery}
                    onChange={(event) => setNoteQuery(event.target.value)}
                    placeholder="Поиск заметок…"
                    className="input h-10 pl-8 text-[16px] sm:h-8 sm:text-[12px]"
                  />
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => void createNote()}
                    disabled={busy}
                    className="btn btn-brand h-10 w-10 shrink-0 p-0 sm:h-8 sm:w-8"
                    title="Новая заметка"
                    aria-label="Новая заметка"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  </button>
                )}
              </div>
              <div className="app-scroll min-h-0 flex-1 p-2">
                {filteredNotes.length === 0 && (
                  <p className="px-2 py-6 text-center text-[11px] text-faint">
                    {notes.length === 0 ? "Заметок пока нет." : "Ничего не найдено."}
                  </p>
                )}
                <div className="space-y-0.5">
                  {filteredNotes.map((note) => (
                    <div
                      key={note.id}
                      className={cn(
                        "group flex min-h-[44px] items-start gap-2 rounded-lg px-2.5 py-2.5 transition sm:py-2",
                        activeNoteId === note.id
                          ? "bg-white/[0.06]"
                          : "hover:bg-white/[0.03]",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => openNote(note.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="flex items-center gap-1.5">
                          {note.pinned && <Pin className="h-3 w-3 shrink-0 text-amber" />}
                          <span className="truncate text-[12px] text-ink/90">{note.title}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-[9.5px] text-faint">
                          {note.folder} · {formatDateTime(note.updatedAt)}
                        </span>
                      </button>
                      {!readOnly && (
                        <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => void togglePin(note)}
                            className="flex h-9 w-9 items-center justify-center rounded-md text-faint transition hover:bg-white/[0.05] hover:text-amber"
                            title={note.pinned ? "Открепить" : "Закрепить"}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteNote(note.id)}
                            className="flex h-9 w-9 items-center justify-center rounded-md text-faint transition hover:bg-rose/10 hover:text-rose"
                            title="Удалить"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </aside>

            <div className={cn("min-w-0 flex-1", !activeNote && "hidden lg:block")}>
              {activeNote ? (
                <div className="flex h-full min-h-0 flex-col">
                  {!readOnly && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-1.5">
                      <button
                        type="button"
                        onClick={() => setLinkOpen(true)}
                        className="btn btn-subtle btn-xs"
                      >
                        <Link2 className="h-3 w-3" />
                        <span className="sm:hidden">Сущности · {activeNote.entityIds.length}</span>
                        <span className="hidden sm:inline">
                          Сущности заметки · {activeNote.entityIds.length}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openNewEntity(activeNote.id)}
                        className="btn btn-subtle btn-xs"
                      >
                        <Plus className="h-3 w-3" />
                        <span className="sm:hidden">Новая</span>
                        <span className="hidden sm:inline">Новая сущность</span>
                      </button>
                    </div>
                  )}
                  <div className="min-h-0 flex-1">
                    <NoteEditor
                      key={activeNote.id}
                      note={activeNote}
                      existingTitles={existingTitles}
                      onUpdated={updateNote}
                      onWikiLink={handleWikiLink}
                      onBack={() => setActiveNoteId(null)}
                      readOnly={readOnly}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <FileText className="h-8 w-8 text-faint/60" />
                  <p className="mt-3 text-[13px] text-muted">Выберите заметку</p>
                  <p className="mt-1 max-w-xs text-[11px] leading-5 text-faint">
                    Или создайте новую — поддерживается Markdown, wiki-ссылки и теги.
                  </p>
                  {!readOnly && (
                    <button type="button" onClick={() => void createNote()} className="btn btn-ghost btn-sm mt-4">
                      <Plus className="h-3.5 w-3.5" /> Новая заметка
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "entities" && (
          <div className="flex h-full min-h-0">
            <aside
              className={cn(
                "flex w-full shrink-0 flex-col border-r border-line bg-[#080a10] lg:w-[320px]",
                activeEntity && "hidden lg:flex",
              )}
            >
              <div className="space-y-2 border-b border-line p-2.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
                    <input
                      value={entityQuery}
                      onChange={(event) => setEntityQuery(event.target.value)}
                      placeholder="Поиск сущностей…"
                      className="input h-10 pl-8 text-[16px] sm:h-8 sm:text-[12px]"
                    />
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => openNewEntity()}
                      className="btn btn-brand h-10 w-10 shrink-0 p-0 sm:h-8 sm:w-8"
                      title="Новая сущность"
                      aria-label="Новая сущность"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setEntityTypeFilter("all")}
                    className={cn(
                      "min-h-8 rounded-md border px-2.5 py-1 text-[11px] transition sm:min-h-0 sm:px-2 sm:py-0.5 sm:text-[10px]",
                      entityTypeFilter === "all"
                        ? "border-brand/40 bg-brand/[0.08] text-ink"
                        : "border-line text-faint hover:text-muted",
                    )}
                  >
                    Все · {entities.length}
                  </button>
                  {presentTypes.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setEntityTypeFilter(type)}
                      className={cn(
                        "flex min-h-8 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] transition sm:min-h-0 sm:px-2 sm:py-0.5 sm:text-[10px]",
                        entityTypeFilter === type
                          ? "border-brand/40 bg-brand/[0.08] text-ink"
                          : "border-line text-faint hover:text-muted",
                      )}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: ENTITY_META[type].color }} />
                      {ENTITY_META[type].plural}
                    </button>
                  ))}
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setRelationSource(null);
                      setRelationOpen(true);
                    }}
                    className="btn btn-ghost btn-xs w-full"
                  >
                    <Link2 className="h-3 w-3" /> Создать связь
                  </button>
                )}
              </div>
              <div className="app-scroll min-h-0 flex-1 p-2">
                {filteredEntities.length === 0 && (
                  <p className="px-2 py-6 text-center text-[11px] text-faint">
                    {entities.length === 0 ? "Сущностей пока нет." : "Ничего не найдено."}
                  </p>
                )}
                <div className="space-y-0.5">
                  {filteredEntities.map((entity) => (
                    <button
                      key={entity.id}
                      type="button"
                      onClick={() => openEntity(entity.id)}
                      className={cn(
                        "flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition sm:py-2",
                        activeEntityId === entity.id ? "bg-white/[0.06]" : "hover:bg-white/[0.03]",
                      )}
                    >
                      <EntityIcon type={entity.type} className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] text-ink/90">{entity.name}</span>
                        <span className="block truncate text-[9.5px] text-faint">
                          {ENTITY_META[entity.type].label}
                        </span>
                      </span>
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: RISK_META[entity.risk].color }}
                        title={`Риск: ${RISK_META[entity.risk].label}`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            <div className={cn("min-w-0 flex-1", !activeEntity && "hidden lg:block")}>
              {activeEntity ? (
                <EntityDetail
                  entity={activeEntity}
                  entities={entities}
                  notes={notes}
                  relations={relations}
                  readOnly={readOnly}
                  onClose={() => setActiveEntityId(null)}
                  onEdit={() => {
                    setEditingEntity(activeEntity);
                    setEntityFormNoteId(undefined);
                    setEntityFormOpen(true);
                  }}
                  onDelete={() => void deleteEntity(activeEntity.id)}
                  onOpenNote={openNote}
                  onCreateRelation={(entity) => {
                    setRelationSource(entity.id);
                    setRelationOpen(true);
                  }}
                  onDeleteRelation={(relationId) => void deleteRelation(relationId)}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <Network className="h-8 w-8 text-faint/60" />
                  <p className="mt-3 text-[13px] text-muted">Выберите сущность</p>
                  <p className="mt-1 max-w-xs text-[11px] leading-5 text-faint">
                    Карточка покажет атрибуты, связи и заметки, где объект упоминается.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "graph" && (
          <div className="h-full min-h-0 p-3 sm:p-4">
            <GraphView
              notes={notes}
              entities={entities}
              relations={relations}
              onOpenEntity={openEntity}
              onOpenNote={openNote}
            />
          </div>
        )}

        {tab === "framework" && (
          <FrameworkView
            tree={framework}
            onChange={setFramework}
            readOnly={readOnly}
            saveState={fwSaveState}
          />
        )}
      </div>

      {/* Модальные окна */}
      <EntityForm
        open={entityFormOpen}
        onClose={() => setEntityFormOpen(false)}
        investigationId={investigation.id}
        entity={editingEntity}
        noteId={entityFormNoteId}
        onSaved={handleEntitySaved}
      />
      <RelationForm
        open={relationOpen}
        onClose={() => setRelationOpen(false)}
        investigationId={investigation.id}
        entities={entities}
        sourceId={relationSource}
        onCreated={handleRelationCreated}
      />
      {activeNote && (
        <LinkEntitiesModal
          open={linkOpen}
          onClose={() => setLinkOpen(false)}
          note={activeNote}
          entities={entities}
          onSaved={(entityIds) => {
            updateNote({ ...activeNote, entityIds });
            setLinkOpen(false);
          }}
          onError={handleError}
        />
      )}
      <InvestigationSettings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        investigation={investigation}
        onSaved={(patch) => {
          setData((current) => ({
            ...current,
            investigation: { ...current.investigation, ...patch },
          }));
          setSettingsOpen(false);
          router.refresh();
        }}
        onDeleted={() => {
          router.push("/dashboard");
          router.refresh();
        }}
        onError={handleError}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function LinkEntitiesModal({
  open,
  onClose,
  note,
  entities,
  onSaved,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  note: Note;
  entities: Entity[];
  onSaved: (entityIds: string[]) => void;
  onError: (caught: unknown, fallback: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>(note.entityIds);
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState("");

  // Синхронизация при открытии другой заметки.
  const [lastNoteId, setLastNoteId] = useState(note.id);
  if (lastNoteId !== note.id) {
    setLastNoteId(note.id);
    setSelected(note.entityIds);
  }

  const filtered = entities.filter((entity) =>
    entity.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  async function save() {
    setPending(true);
    try {
      const res = await api<{ note: Note }>(`/api/notes/${note.id}`, {
        method: "PATCH",
        body: JSON.stringify({ entityIds: selected }),
      });
      onSaved(res.note.entityIds);
    } catch (caught) {
      onError(caught, "Не удалось сохранить связи.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Сущности заметки" description="Отметьте объекты, которые упоминаются в этой заметке.">
      <div className="p-5">
        <input
          className="input h-11 text-[16px] sm:h-9 sm:text-[12px]"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск сущности…"
        />
        <div className="app-scroll mt-3 max-h-[40vh] space-y-0.5 overflow-y-auto">
          {filtered.length === 0 && (
            <p className="py-4 text-center text-[11px] text-faint">Сущности не найдены.</p>
          )}
          {filtered.map((entity) => {
            const checked = selected.includes(entity.id);
            return (
              <button
                key={entity.id}
                type="button"
                onClick={() =>
                  setSelected((current) =>
                    checked ? current.filter((id) => id !== entity.id) : [...current, entity.id],
                  )
                }
                className={cn(
                  "flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition",
                  checked ? "bg-brand/[0.08]" : "hover:bg-white/[0.03]",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                    checked ? "border-brand bg-brand text-[#0a0713]" : "border-line",
                  )}
                >
                  {checked && <span className="text-[10px] leading-none">✓</span>}
                </span>
                <EntityIcon type={entity.type} className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-[12px] text-ink/90">{entity.name}</span>
                <span className="shrink-0 text-[9px] text-faint">{ENTITY_META[entity.type].label}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={pending}>
            Отмена
          </button>
          <button type="button" className="btn btn-brand" onClick={() => void save()} disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            Сохранить · {selected.length}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

function InvestigationSettings({
  open,
  onClose,
  investigation,
  onSaved,
  onDeleted,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  investigation: InvestigationData["investigation"];
  onSaved: (patch: { name: string; description: string; color: string }) => void;
  onDeleted: () => void;
  onError: (caught: unknown, fallback: string) => void;
}) {
  const [name, setName] = useState(investigation.name);
  const [description, setDescription] = useState(investigation.description);
  const [color, setColor] = useState(investigation.color);
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [lastId, setLastId] = useState(investigation.id);
  if (lastId !== investigation.id) {
    setLastId(investigation.id);
    setName(investigation.name);
    setDescription(investigation.description);
    setColor(investigation.color);
    setConfirmDelete(false);
  }

  async function save() {
    if (name.trim().length < 2) return;
    setPending(true);
    try {
      await api(`/api/investigations/${investigation.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim(), description: description.trim(), color }),
      });
      onSaved({ name: name.trim(), description: description.trim(), color });
    } catch (caught) {
      onError(caught, "Не удалось сохранить исследование.");
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    setPending(true);
    try {
      await api(`/api/investigations/${investigation.id}`, { method: "DELETE" });
      onDeleted();
    } catch (caught) {
      onError(caught, "Не удалось удалить исследование.");
      setPending(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Настройки исследования">
      <div className="p-5">
        <label className="label" htmlFor="inv-name">Название</label>
        <input
          id="inv-name"
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={100}
        />
        <label className="label mt-4" htmlFor="inv-desc">Описание</label>
        <textarea
          id="inv-desc"
          className="textarea min-h-20"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={2000}
        />
        <span className="label mt-4">Цвет</span>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setColor(option)}
              className={cn(
                "h-10 w-10 rounded-lg border-2 transition sm:h-8 sm:w-8",
                color === option ? "scale-105 border-white/70" : "border-transparent opacity-70 hover:opacity-100",
              )}
              style={{ backgroundColor: option }}
              aria-label={`Цвет ${option}`}
              aria-pressed={color === option}
            />
          ))}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={pending}>
            Отмена
          </button>
          <button type="button" className="btn btn-brand" onClick={() => void save()} disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PencilLine className="h-4 w-4" />}
            Сохранить
          </button>
        </div>

        <div className="mt-6 border-t border-line pt-4">
          {confirmDelete ? (
            <div className="rounded-lg border border-rose/25 bg-rose/[0.06] p-3">
              <p className="flex items-center gap-2 text-[12px] text-rose">
                <AlertCircle className="h-4 w-4 shrink-0" />
                Удалить исследование со всеми заметками, сущностями и связями?
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setConfirmDelete(false)} disabled={pending}>
                  Отмена
                </button>
                <button type="button" className="btn btn-danger btn-xs" onClick={() => void remove()} disabled={pending}>
                  {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                  Удалить навсегда
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex items-center gap-1.5 text-[11px] text-faint transition hover:text-rose"
            >
              <Trash2 className="h-3.5 w-3.5" /> Удалить исследование
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
