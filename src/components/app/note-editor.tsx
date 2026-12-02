"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Bold,
  Check,
  Clock,
  Columns2,
  Eye,
  Folder,
  Hash,
  Heading2,
  Italic,
  Link2,
  ListTodo,
  Loader2,
  PencilLine,
  Save,
  Tag,
} from "lucide-react";
import { MarkdownPreview } from "@/components/app/markdown-preview";
import { api, ApiClientError } from "@/lib/api-client";
import type { Note } from "@/lib/types";
import { cn, extractTags, formatDateTime } from "@/lib/utils";

type Mode = "editor" | "split" | "preview";
type SaveState = "saved" | "dirty" | "saving" | "error";

export function NoteEditor({
  note,
  existingTitles,
  onUpdated,
  onWikiLink,
  onBack,
  readOnly,
}: {
  note: Note;
  existingTitles: Set<string>;
  onUpdated: (note: Note) => void;
  onWikiLink: (title: string) => void;
  onBack?: () => void;
  readOnly?: boolean;
}) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [folder, setFolder] = useState(note.folder);
  const [mode, setMode] = useState<Mode>("split");
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hydrated = useRef(false);
  const latest = useRef({ title, content, folder });

  latest.current = { title, content, folder };

  const save = useCallback(async () => {
    if (readOnly) return;
    setSaveState("saving");
    setError(null);
    try {
      const data = await api<{ note: Note }>(`/api/notes/${note.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: latest.current.title,
          content: latest.current.content,
          folder: latest.current.folder,
        }),
      });
      setSaveState("saved");
      onUpdated(data.note);
    } catch (caught) {
      setSaveState("error");
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Не удалось сохранить заметку.",
      );
    }
  }, [note.id, onUpdated, readOnly]);

  useEffect(() => {
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    setSaveState("dirty");
    const timer = window.setTimeout(() => {
      void save();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [title, content, folder, save]);

  useEffect(() => {
    if (saveState !== "dirty" && saveState !== "saving" && saveState !== "error") return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveState]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [save]);

  const tags = useMemo(() => extractTags(content), [content]);
  const words = useMemo(
    () => content.trim().split(/\s+/).filter(Boolean).length,
    [content],
  );

  function insert(before: string, after = "", placeholder = "текст") {
    if (readOnly) return;
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent((value) => `${value}${before}${placeholder}${after}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = `${content.slice(0, start)}${before}${selected}${after}${content.slice(end)}`;
    setContent(next);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  function insertLine(prefix: string) {
    if (readOnly) return;
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const lineStart = content.lastIndexOf("\n", start - 1) + 1;
    const next = `${content.slice(0, lineStart)}${prefix}${content.slice(lineStart)}`;
    setContent(next);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  }

  const statusMap: Record<SaveState, { label: string; icon: typeof Check; tone: string }> = {
    saved: { label: "Сохранено", icon: Check, tone: "text-emerald" },
    dirty: { label: "Не сохранено", icon: Clock, tone: "text-amber" },
    saving: { label: "Сохранение…", icon: Loader2, tone: "text-brand" },
    error: { label: "Ошибка", icon: AlertCircle, tone: "text-rose" },
  };
  const StatusIcon = statusMap[saveState].icon;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#090b11]">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 sm:px-5 sm:py-2.5">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="btn btn-subtle h-10 w-10 shrink-0 p-0 sm:h-7 sm:w-7 lg:hidden"
            aria-label="К списку заметок"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <div className="flex items-center gap-1 rounded-lg border border-line bg-black/20 p-0.5">
          {([
            ["editor", PencilLine, "Редактор"],
            ["split", Columns2, "Разделённый вид"],
            ["preview", Eye, "Предпросмотр"],
          ] as const).map(([value, Icon, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-md transition sm:h-7 sm:w-7",
                value === "split" && "hidden md:flex",
                mode === value
                  ? "bg-white/[0.08] text-ink"
                  : "text-faint hover:text-ink",
              )}
              aria-label={label}
              title={label}
              aria-pressed={mode === value}
            >
              <Icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
          ))}
        </div>

        <div className="hidden h-4 w-px bg-line sm:block" />

        <div className="order-last flex w-full items-center gap-0.5 overflow-x-auto pb-0.5 sm:order-none sm:w-auto sm:overflow-visible sm:pb-0">
          <button type="button" onClick={() => insertLine("## ")} className="btn btn-subtle h-9 w-9 shrink-0 p-0 sm:h-7 sm:w-7" title="Заголовок" aria-label="Заголовок">
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => insert("**", "**")} className="btn btn-subtle h-9 w-9 shrink-0 p-0 sm:h-7 sm:w-7" title="Жирный" aria-label="Жирный">
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => insert("_", "_")} className="btn btn-subtle h-9 w-9 shrink-0 p-0 sm:h-7 sm:w-7" title="Курсив" aria-label="Курсив">
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => insert("[[", "]]", "Название заметки")} className="btn btn-subtle h-9 w-9 shrink-0 p-0 sm:h-7 sm:w-7" title="Wiki-ссылка" aria-label="Wiki-ссылка">
            <Link2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => insertLine("- [ ] ")} className="btn btn-subtle h-9 w-9 shrink-0 p-0 sm:h-7 sm:w-7" title="Чек-лист" aria-label="Чек-лист">
            <ListTodo className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => insert(" #", "", "тег")} className="btn btn-subtle h-9 w-9 shrink-0 p-0 sm:h-7 sm:w-7" title="Тег" aria-label="Тег">
            <Hash className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span className={cn("flex items-center gap-1.5 text-[11px] sm:text-[10px]", statusMap[saveState].tone)}>
            <StatusIcon
              className={cn("h-3 w-3", saveState === "saving" && "animate-spin")}
            />
            <span className="inline">{statusMap[saveState].label}</span>
          </span>
          {saveState !== "saved" && !readOnly && (
            <button type="button" onClick={() => void save()} className="btn btn-ghost btn-xs" aria-label="Сохранить">
              <Save className="h-3 w-3" />
              <span className="hidden sm:inline">Сохранить</span>
            </button>
          )}
        </div>
      </div>

      <div className="border-b border-line px-4 py-3 sm:px-5">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => {
            if (saveState === "dirty") void save();
          }}
          placeholder="Без названия"
          className="w-full bg-transparent text-xl font-semibold tracking-[-0.025em] text-ink outline-none placeholder:text-faint sm:text-2xl"
          readOnly={readOnly}
          maxLength={160}
        />
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-faint">
          <label className="flex items-center gap-1.5">
            <Folder className="h-3 w-3" />
            <input
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
              className="w-32 bg-transparent text-[16px] text-muted outline-none placeholder:text-faint focus:text-ink sm:text-[10px]"
              placeholder="Папка"
              readOnly={readOnly}
              maxLength={80}
            />
          </label>
          <span className="flex items-center gap-1.5">
            <Clock className="h-3 w-3" />
            {formatDateTime(note.updatedAt)}
          </span>
          <span className="font-mono">{words} слов</span>
          {tags.length > 0 && (
            <span className="flex items-center gap-1.5 text-brand-soft/80">
              <Tag className="h-3 w-3" />
              {tags.slice(0, 4).join(" · ")}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 border-b border-rose/20 bg-rose/[0.05] px-4 py-2 text-[11px] text-rose">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
          {error.includes("Пробный период") && (
            <a href="/billing" className="ml-auto underline underline-offset-2">
              Тарифы
            </a>
          )}
        </div>
      )}

      <div
        className={cn(
          "grid min-h-0 flex-1",
          mode === "split" && "md:grid-cols-2",
        )}
      >
        {(mode === "editor" || mode === "split") && (
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            onBlur={() => {
              if (saveState === "dirty") void save();
            }}
            onKeyDown={(event) => {
              if (event.key === "Tab") {
                event.preventDefault();
                insert("  ");
              }
            }}
            placeholder="Начните писать. Поддерживается Markdown, [[wiki-ссылки]] и #теги…"
            className={cn(
              "editor-textarea h-full min-h-[220px] w-full resize-none overflow-y-auto bg-transparent px-4 py-4 text-[#c7cfdf] outline-none placeholder:text-faint/70 sm:min-h-[300px] sm:px-6 sm:py-5",
              mode === "split" && "border-b border-line md:border-b-0 md:border-r",
            )}
            readOnly={readOnly}
            spellCheck={false}
          />
        )}

        {(mode === "preview" || mode === "split") && (
          <div
            className={cn(
              "overflow-y-auto px-4 py-4 sm:px-6 sm:py-5",
              mode === "split" && "hidden md:block",
            )}
          >
            <MarkdownPreview
              content={content}
              existingTitles={existingTitles}
              onWikiLink={onWikiLink}
            />
          </div>
        )}
      </div>
    </div>
  );
}
