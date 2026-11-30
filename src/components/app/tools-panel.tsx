"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  FileSearch,
  Loader2,
  Plus,
  Radar,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { EntityIcon } from "@/components/app/entity-icon";
import { api, ApiClientError } from "@/lib/api-client";
import { ENTITY_META } from "@/lib/entity-meta";
import type { DnsRecordType, LookupKind, LookupResult } from "@/lib/lookup-types";
import type { Ioc, IocType } from "@/lib/utils";
import { extractIocs, formatDateTime } from "@/lib/utils";
import type { Note } from "@/lib/types";
import { cn } from "@/lib/utils";

const RECORD_TYPES: DnsRecordType[] = ["A", "AAAA", "MX", "TXT", "NS", "CNAME", "SOA"];

const IOC_ENTITY_TYPE: Record<IocType, "domain" | "ip" | "email" | "wallet" | "hash"> = {
  domain: "domain",
  ip: "ip",
  email: "email",
  wallet: "wallet",
  hash: "hash",
};

export interface LookupRequest {
  query: string;
  type: LookupKind;
  nonce: number;
}

export function ToolsPanel({
  notes,
  readOnly,
  onAddIoc,
  request,
}: {
  notes: Note[];
  readOnly?: boolean;
  onAddIoc: (ioc: Ioc, noteId: string) => void;
  request?: LookupRequest | null;
}) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<LookupKind>("dns");
  const [recordType, setRecordType] = useState<DnsRecordType>("A");
  const [result, setResult] = useState<LookupResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);

  const [noteId, setNoteId] = useState(notes[0]?.id ?? "");
  const [iocs, setIocs] = useState<Ioc[] | null>(null);

  const runLookup = useCallback(
    async (value: string, kind: LookupKind, record: DnsRecordType) => {
      const trimmed = value.trim();
      if (!trimmed) {
        setError("Укажите домен или IP-адрес.");
        return;
      }
      setLoading(true);
      setError(null);
      setResult(null);
      setShowRaw(false);
      try {
        const params = new URLSearchParams({ query: trimmed, type: kind });
        if (kind === "dns") params.set("recordType", record);
        const data = await api<LookupResult>(`/api/tools/lookup?${params.toString()}`);
        setResult(data);
      } catch (caught) {
        setError(
          caught instanceof ApiClientError ? caught.message : "Не удалось выполнить проверку.",
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!request) return;
    setQuery(request.query);
    setType(request.type);
    void runLookup(request.query, request.type, recordType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce]);

  const selectedNote = useMemo(
    () => notes.find((note) => note.id === noteId) ?? null,
    [notes, noteId],
  );

  function scanNote() {
    if (!selectedNote) return;
    setIocs(extractIocs(selectedNote.content));
  }

  return (
    <div className="app-scroll h-full min-h-0 overflow-y-auto p-4 sm:p-5">
      <div className="grid gap-5 xl:grid-cols-2">
        {/* Проверка инфраструктуры */}
        <section className="rounded-xl border border-line bg-panel/60 p-4">
          <div className="flex items-center gap-2">
            <Radar className="h-4 w-4 text-cyan" />
            <h3 className="text-[13px] font-semibold text-ink">Проверка инфраструктуры</h3>
          </div>
          <p className="mt-1 text-[11px] leading-5 text-faint">
            Публичные DNS и RDAP/WHOIS-реестры. Запрос уходит только к открытому источнику.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <input
              className="input h-10 flex-1"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="example.com или 203.0.113.42"
              onKeyDown={(event) => {
                if (event.key === "Enter") void runLookup(query, type, recordType);
              }}
            />
            <select
              className="select h-10 w-auto"
              value={type}
              onChange={(event) => setType(event.target.value as LookupKind)}
              aria-label="Тип проверки"
            >
              <option value="dns">DNS</option>
              <option value="domain">WHOIS домена</option>
              <option value="ip">RDAP IP</option>
            </select>
            {type === "dns" && (
              <select
                className="select h-10 w-auto"
                value={recordType}
                onChange={(event) => setRecordType(event.target.value as DnsRecordType)}
                aria-label="Тип записи"
              >
                {RECORD_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="btn btn-brand h-10"
              onClick={() => void runLookup(query, type, recordType)}
              disabled={loading}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
              Проверить
            </button>
          </div>

          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose/20 bg-rose/[0.06] px-3 py-2.5 text-[12px] text-rose">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}

          {result && (
            <div className="mt-4 rounded-lg border border-line bg-[#080a10] p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[12px] font-medium text-ink">{result.title}</p>
                  <p className="mt-0.5 text-[9.5px] text-faint">
                    {result.source} · срез {formatDateTime(result.fetchedAt)}
                  </p>
                </div>
                <span className="badge shrink-0 text-cyan">{result.kind.toUpperCase()}</span>
              </div>

              <div className="mt-3 overflow-hidden rounded-md border border-line-soft">
                {result.summary.map((row, index) => (
                  <div
                    key={row.label}
                    className={cn(
                      "flex items-start justify-between gap-3 px-2.5 py-1.5 text-[11px]",
                      index > 0 && "border-t border-line-soft",
                    )}
                  >
                    <span className="shrink-0 text-faint">{row.label}</span>
                    <span className="break-all text-right font-mono text-[10.5px] text-ink/90">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>

              {result.records.length > 0 && (
                <div className="mt-3">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                    Записи
                  </p>
                  <div className="mt-1.5 space-y-1">
                    {result.records.map((record, index) => (
                      <div
                        key={`${record.type}-${index}`}
                        className="flex items-center gap-2 rounded-md bg-white/[0.02] px-2 py-1 font-mono text-[10.5px]"
                      >
                        <span className="shrink-0 text-cyan">{record.type}</span>
                        <span className="break-all text-ink/90">{record.value}</span>
                        {record.ttl != null && (
                          <span className="ml-auto shrink-0 text-faint">TTL {record.ttl}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.events.length > 0 && (
                <div className="mt-3">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                    События реестра
                  </p>
                  <div className="mt-1.5 space-y-1">
                    {result.events.map((event, index) => (
                      <div key={index} className="flex justify-between gap-2 text-[10.5px]">
                        <span className="text-muted">{event.action}</span>
                        <span className="font-mono text-faint">{event.date.slice(0, 10)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.statuses.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {result.statuses.map((status) => (
                    <span key={status} className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] text-faint">
                      {status}
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowRaw((value) => !value)}
                className="mt-3 flex items-center gap-1 text-[10px] text-faint transition hover:text-ink"
              >
                <ChevronDown className={cn("h-3 w-3 transition", showRaw && "rotate-180")} />
                {showRaw ? "Скрыть исходный ответ" : "Показать исходный ответ (JSON)"}
              </button>
              {showRaw && (
                <pre className="mt-2 max-h-64 overflow-auto rounded-md border border-line bg-black/40 p-2 font-mono text-[9.5px] leading-4 text-muted">
                  {JSON.stringify(result.raw, null, 2)}
                </pre>
              )}
            </div>
          )}
        </section>

        {/* Извлечение IOC */}
        <section className="rounded-xl border border-line bg-panel/60 p-4">
          <div className="flex items-center gap-2">
            <ScanLine className="h-4 w-4 text-lime" />
            <h3 className="text-[13px] font-semibold text-ink">Извлечение IOC из заметки</h3>
          </div>
          <p className="mt-1 text-[11px] leading-5 text-faint">
            Локальный поиск доменов, IP, email, кошельков и хешей в тексте. Ничего не
            отправляется на сервер.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <select
              className="select h-10 flex-1"
              value={noteId}
              onChange={(event) => {
                setNoteId(event.target.value);
                setIocs(null);
              }}
              aria-label="Заметка для сканирования"
            >
              {notes.length === 0 && <option value="">Нет заметок</option>}
              {notes.map((note) => (
                <option key={note.id} value={note.id}>
                  {note.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-ghost h-10"
              onClick={scanNote}
              disabled={!selectedNote}
            >
              <FileSearch className="h-4 w-4" /> Извлечь IOC
            </button>
          </div>

          {iocs && (
            <div className="mt-4">
              {iocs.length === 0 ? (
                <p className="rounded-lg border border-line bg-white/[0.02] px-3 py-3 text-[11px] text-faint">
                  Индикаторы не найдены в этой заметке.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {iocs.map((ioc) => {
                    const entityType = IOC_ENTITY_TYPE[ioc.type];
                    return (
                      <div
                        key={`${ioc.type}-${ioc.value}`}
                        className="flex items-center gap-2 rounded-lg border border-line bg-white/[0.02] px-2.5 py-2"
                      >
                        <EntityIcon type={entityType} className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink/90">
                          {ioc.value}
                        </span>
                        <span className="shrink-0 text-[9px] text-faint">
                          {ENTITY_META[entityType].label}
                        </span>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => selectedNote && onAddIoc(ioc, selectedNote.id)}
                            className="btn btn-subtle btn-xs shrink-0"
                            title="Добавить как сущность"
                          >
                            <Plus className="h-3 w-3" /> В граф
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald/15 bg-emerald/[0.04] px-3 py-2.5 text-[10.5px] leading-4 text-emerald/90">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Проверяйте только публичную инфраструктуру. Не взаимодействуйте с
            подозрительными хостами напрямую.
          </div>
        </section>
      </div>
    </div>
  );
}
