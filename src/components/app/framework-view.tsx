"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  ExternalLink,
  GitBranch,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { buildFrameworkTemplate } from "@/lib/framework-template";
import type { FrameworkNode } from "@/lib/types";
import { cn, safeExternalUrl } from "@/lib/utils";

const ROW = 30;
const COL = 212;
const NODE_W = 178;
const NODE_H = 26;
const PAD = 28;

const DEPTH_COLORS = ["#a78bfa", "#22d3ee", "#a3e635", "#fbbf24", "#f472b6", "#94a3b8"];

interface Positioned {
  node: FrameworkNode;
  x: number;
  y: number;
  depth: number;
  hasChildren: boolean;
  collapsed: boolean;
}

function findNode(node: FrameworkNode, id: string): FrameworkNode | null {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

function mapTree(node: FrameworkNode, fn: (n: FrameworkNode) => FrameworkNode): FrameworkNode {
  const mapped = fn(node);
  return { ...mapped, children: mapped.children.map((child) => mapTree(child, fn)) };
}

function updateNode(tree: FrameworkNode, id: string, patch: Partial<FrameworkNode>): FrameworkNode {
  return mapTree(tree, (n) => (n.id === id ? { ...n, ...patch } : n));
}

function addChild(tree: FrameworkNode, parentId: string, child: FrameworkNode): FrameworkNode {
  return mapTree(tree, (n) => (n.id === parentId ? { ...n, children: [...n.children, child] } : n));
}

function removeNode(tree: FrameworkNode, id: string): FrameworkNode {
  const prune = (n: FrameworkNode): FrameworkNode => ({
    ...n,
    children: n.children.filter((c) => c.id !== id).map(prune),
  });
  return prune(tree);
}

function countNodes(node: FrameworkNode): number {
  return 1 + node.children.reduce((sum, child) => sum + countNodes(child), 0);
}

function newNode(label: string): FrameworkNode {
  return { id: globalThis.crypto.randomUUID(), label, children: [] };
}

export function FrameworkView({
  tree,
  onChange,
  readOnly,
  saveState,
}: {
  tree: FrameworkNode;
  onChange: (tree: FrameworkNode) => void;
  readOnly?: boolean;
  saveState: "saved" | "saving" | "error";
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [draftLabel, setDraftLabel] = useState("");
  const [draftUrl, setDraftUrl] = useState("");

  const selected = selectedId ? findNode(tree, selectedId) : null;

  useEffect(() => {
    if (selected) {
      setDraftLabel(selected.label);
      setDraftUrl(selected.url ?? "");
    }
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const layout = useMemo(() => {
    const positions: Positioned[] = [];
    const edges: Array<{ from: string; to: string }> = [];
    let leafIndex = 0;
    let maxDepth = 0;

    function walk(node: FrameworkNode, depth: number, parentId: string | null): number {
      maxDepth = Math.max(maxDepth, depth);
      const x = PAD + depth * COL;
      const isCollapsed = collapsed.has(node.id);
      const kids = isCollapsed ? [] : node.children;
      let y: number;
      if (kids.length === 0) {
        y = PAD + leafIndex * ROW + NODE_H / 2;
        leafIndex += 1;
      } else {
        const childYs = kids.map((child) => walk(child, depth + 1, node.id));
        y = (childYs[0] + childYs[childYs.length - 1]) / 2;
      }
      positions.push({
        node,
        x,
        y,
        depth,
        hasChildren: node.children.length > 0,
        collapsed: isCollapsed,
      });
      if (parentId) edges.push({ from: parentId, to: node.id });
      return y;
    }

    walk(tree, 0, null);
    const byId = new Map(positions.map((p) => [p.node.id, p]));
    const width = PAD * 2 + (maxDepth + 1) * COL;
    const height = PAD * 2 + Math.max(1, leafIndex) * ROW;
    return { positions, edges, byId, width, height };
  }, [tree, collapsed]);

  function commitDraft() {
    if (!selected) return;
    const label = draftLabel.trim() || selected.label;
    const url = draftUrl.trim();
    onChange(updateNode(tree, selected.id, { label, url: url || undefined }));
  }

  function toggleCollapse(id: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const total = countNodes(tree);
  const selectedUrl = safeExternalUrl(selected?.url);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Панель управления */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-[#0b0e14] px-3 py-2">
        <span className="flex items-center gap-1.5 text-[10px] text-muted">
          <GitBranch className="h-3.5 w-3.5 text-brand" />
          Фреймворк методов
        </span>
        <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] text-faint">
          {total} узлов
        </span>
        <span
          className={cn(
            "font-mono text-[9px]",
            saveState === "saved" && "text-emerald",
            saveState === "saving" && "text-brand",
            saveState === "error" && "text-rose",
          )}
        >
          {saveState === "saved" ? "сохранено" : saveState === "saving" ? "сохранение…" : "ошибка сохранения"}
        </span>

        <div className="ml-auto flex items-center gap-1.5">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => onChange(buildFrameworkTemplate(tree.label))}
                className="btn btn-ghost btn-xs"
                title="Заменить легальным шаблоном открытых источников"
              >
                <Sparkles className="h-3 w-3" /> Шаблон
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...tree, children: [] })}
                className="btn btn-subtle btn-xs"
                title="Очистить дерево"
              >
                Очистить
              </button>
            </>
          )}
        </div>
      </div>

      {/* Редактор выбранного узла */}
      {selected && !readOnly && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-[#0a0d13] px-3 py-2">
          <input
            className="input h-8 w-48 text-[12px]"
            value={draftLabel}
            onChange={(event) => setDraftLabel(event.target.value)}
            onBlur={commitDraft}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitDraft();
            }}
            placeholder="Название узла"
            maxLength={120}
          />
          <input
            className="input h-8 w-56 text-[12px]"
            value={draftUrl}
            onChange={(event) => setDraftUrl(event.target.value)}
            onBlur={commitDraft}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitDraft();
            }}
            placeholder="Ссылка на источник (https://…)"
            maxLength={500}
          />
          <button
            type="button"
            onClick={() => {
              const child = newNode("Новый узел");
              onChange(addChild(tree, selected.id, child));
              setCollapsed((current) => {
                const next = new Set(current);
                next.delete(selected.id);
                return next;
              });
              setSelectedId(child.id);
            }}
            className="btn btn-ghost btn-xs"
          >
            <Plus className="h-3 w-3" /> Дочерний
          </button>
          {selectedUrl && (
            <a
              href={selectedUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="btn btn-subtle btn-xs"
              title="Открыть источник"
            >
              <ExternalLink className="h-3 w-3" /> Открыть
            </a>
          )}
          {selected.id !== tree.id && (
            <button
              type="button"
              onClick={() => {
                onChange(removeNode(tree, selected.id));
                setSelectedId(null);
              }}
              className="btn btn-danger btn-xs"
            >
              <Trash2 className="h-3 w-3" /> Удалить
            </button>
          )}
        </div>
      )}

      {/* Полотно дерева */}
      <div className="app-scroll relative min-h-0 flex-1 overflow-auto bg-[#080a10]">
        {tree.children.length === 0 && !selected ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center px-6 text-center">
            <GitBranch className="h-8 w-8 text-faint/60" />
            <p className="mt-3 text-[12px] text-muted">Фреймворк пока пуст</p>
            <p className="mt-1 max-w-sm text-[10.5px] leading-5 text-faint">
              Соберите дерево методов и источников: категории → подкатегории → инструменты.
              Или начните с легального шаблона.
            </p>
            {!readOnly && (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => onChange(buildFrameworkTemplate(tree.label))}
                  className="btn btn-brand btn-sm"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Загрузить шаблон
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const child = newNode("Новая категория");
                    onChange(addChild(tree, tree.id, child));
                    setSelectedId(child.id);
                  }}
                  className="btn btn-ghost btn-sm"
                >
                  <Plus className="h-3.5 w-3.5" /> Категория
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="relative" style={{ width: layout.width, height: layout.height }}>
            <svg
              width={layout.width}
              height={layout.height}
              className="pointer-events-none absolute inset-0"
            >
              {layout.edges.map((edge) => {
                const a = layout.byId.get(edge.from);
                const b = layout.byId.get(edge.to);
                if (!a || !b) return null;
                const x1 = a.x + NODE_W;
                const y1 = a.y;
                const x2 = b.x;
                const y2 = b.y;
                const mx = (x1 + x2) / 2;
                const active = selectedId === edge.from || selectedId === edge.to;
                return (
                  <path
                    key={`${edge.from}-${edge.to}`}
                    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={active ? "#c4b5fd" : "#39415a"}
                    strokeWidth={active ? 1.6 : 1}
                    strokeOpacity={active ? 0.9 : 0.6}
                  />
                );
              })}
            </svg>

            {layout.positions.map((p) => {
              const color = DEPTH_COLORS[Math.min(p.depth, DEPTH_COLORS.length - 1)];
              const active = selectedId === p.node.id;
              return (
                <div
                  key={p.node.id}
                  className="absolute flex items-center"
                  style={{ left: p.x, top: p.y - NODE_H / 2, width: NODE_W, height: NODE_H }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(p.node.id)}
                    title={p.node.label}
                    className={cn(
                      "flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md border px-2 text-left transition",
                      active
                        ? "border-brand/50 bg-brand/[0.1]"
                        : "border-line bg-[#0c0f16] hover:border-[#313a4e]",
                    )}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full border"
                      style={{ borderColor: color, backgroundColor: `${color}33` }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[10.5px] text-ink/90">
                      {p.node.label}
                    </span>
                    {p.node.url && <ExternalLink className="h-2.5 w-2.5 shrink-0 text-faint" />}
                  </button>
                  {p.hasChildren && (
                    <button
                      type="button"
                      onClick={() => toggleCollapse(p.node.id)}
                      className="ml-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-faint transition hover:text-ink"
                      title={p.collapsed ? "Развернуть" : "Свернуть"}
                      aria-label={p.collapsed ? "Развернуть" : "Свернуть"}
                    >
                      <ChevronRight
                        className={cn("h-3 w-3 transition", !p.collapsed && "rotate-90")}
                      />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-line bg-[#0a0d13] px-3 py-1.5 text-[9.5px] text-faint">
        Нажмите узел, чтобы переименовать, добавить ссылку или дочерний элемент. Стрелка —
        свернуть ветку. Только открытые источники и законные методы.
      </div>
    </div>
  );
}
