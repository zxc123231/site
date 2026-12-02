"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import {
  Crosshair,
  Eye,
  EyeOff,
  FileText,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { ENTITY_META, ENTITY_TYPES } from "@/lib/entity-meta";
import type { Entity, EntityType, Note, Relation } from "@/lib/types";
import { cn, extractWikiLinks, truncate } from "@/lib/utils";

interface GraphNode extends SimulationNodeDatum {
  id: string;
  label: string;
  kind: "note" | "entity";
  entityType?: EntityType;
  color: string;
  radius: number;
  degree: number;
}

interface GraphLink extends SimulationLinkDatum<GraphNode> {
  id: string;
  kind: "note-entity" | "relation" | "note-note";
}

interface GraphViewProps {
  notes: Note[];
  entities: Entity[];
  relations: Relation[];
  onOpenEntity?: (entityId: string) => void;
  onOpenNote?: (noteId: string) => void;
}

interface Pan {
  x: number;
  y: number;
  k: number;
}

export function GraphView({
  notes,
  entities,
  relations,
  onOpenEntity,
  onOpenNote,
}: GraphViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<Simulation<GraphNode, GraphLink> | null>(null);
  const panRef = useRef<Pan>({ x: 0, y: 0, k: 1 });
  const panStart = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const draggedNode = useRef<GraphNode | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{
    dist: number;
    cx: number;
    cy: number;
    panX: number;
    panY: number;
    k: number;
  } | null>(null);

  const [width, setWidth] = useState(900);
  const [height, setHeight] = useState(560);
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [links, setLinks] = useState<GraphLink[]>([]);
  const [pan, setPan] = useState<Pan>({ x: 0, y: 0, k: 1 });
  const [showNotes, setShowNotes] = useState(true);
  const [hiddenTypes, setHiddenTypes] = useState<Set<EntityType>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  panRef.current = pan;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      setWidth(Math.max(320, rect.width));
      setHeight(Math.max(380, rect.height));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const graphData = useMemo(() => {
    const visibleEntities = entities.filter((entity) => !hiddenTypes.has(entity.type));
    const noteNodes = showNotes ? notes : [];
    const degree = new Map<string, number>();

    const noteLinks: Array<{ noteId: string; entityId: string }> = [];
    for (const note of notes) {
      for (const entityId of note.entityIds) {
        if (visibleEntities.some((entity) => entity.id === entityId)) {
          noteLinks.push({ noteId: note.id, entityId });
        }
      }
    }
    for (const relation of relations) {
      degree.set(relation.sourceId, (degree.get(relation.sourceId) ?? 0) + 1);
      degree.set(relation.targetId, (degree.get(relation.targetId) ?? 0) + 1);
    }
    for (const link of noteLinks) {
      degree.set(link.entityId, (degree.get(link.entityId) ?? 0) + 1);
      degree.set(link.noteId, (degree.get(link.noteId) ?? 0) + 1);
    }

    const entityNodes: GraphNode[] = visibleEntities.map((entity) => ({
      id: entity.id,
      label: entity.name,
      kind: "entity",
      entityType: entity.type,
      color: ENTITY_META[entity.type]?.color ?? "#94a3b8",
      radius: 5 + Math.min(5, (degree.get(entity.id) ?? 0) * 0.8),
      degree: degree.get(entity.id) ?? 0,
    }));

    const noteNodeList: GraphNode[] = noteNodes.map((note) => ({
      id: `note:${note.id}`,
      label: note.title,
      kind: "note",
      color: "#a78bfa",
      radius: 6 + Math.min(3, (degree.get(note.id) ?? 0) * 0.5),
      degree: degree.get(note.id) ?? 0,
    }));

    const allNodes = [...entityNodes, ...noteNodeList];
    const allLinks: GraphLink[] = [];

    for (const link of noteLinks) {
      if (!showNotes) continue;
      allLinks.push({
        id: `ne-${link.noteId}-${link.entityId}`,
        kind: "note-entity",
        source: `note:${link.noteId}`,
        target: link.entityId,
      });
    }

    for (const relation of relations) {
      if (
        visibleEntities.some((entity) => entity.id === relation.sourceId) &&
        visibleEntities.some((entity) => entity.id === relation.targetId)
      ) {
        allLinks.push({
          id: `rel-${relation.id}`,
          kind: "relation",
          source: relation.sourceId,
          target: relation.targetId,
        });
      }
    }

    if (showNotes) {
      const titleMap = new Map(notes.map((note) => [note.title.toLowerCase(), note.id]));
      for (const note of notes) {
        for (const target of extractWikiLinks(note.content)) {
          const targetId = titleMap.get(target.toLowerCase());
          if (!targetId || targetId === note.id) continue;
          allLinks.push({
            id: `nn-${note.id}-${targetId}`,
            kind: "note-note",
            source: `note:${note.id}`,
            target: `note:${targetId}`,
          });
        }
      }
    }

    return { nodes: allNodes, links: allLinks };
  }, [notes, entities, relations, showNotes, hiddenTypes]);

  useEffect(() => {
    if (!graphData.nodes.length) {
      setNodes([]);
      setLinks([]);
      simulationRef.current?.stop();
      return;
    }

    const centerX = width / 2;
    const centerY = height / 2;
    const simulationNodes: GraphNode[] = graphData.nodes.map((node, index) => {
      const angle = (index / graphData.nodes.length) * Math.PI * 2;
      const distance = 110 + (index % 4) * 28;
      return {
        ...node,
        x: centerX + Math.cos(angle) * distance,
        y: centerY + Math.sin(angle) * distance,
      };
    });

    const simulationLinks: GraphLink[] = graphData.links.map((link) => ({ ...link }));

    const simulation = forceSimulation<GraphNode>(simulationNodes)
      .force(
        "link",
        forceLink<GraphNode, GraphLink>(simulationLinks)
          .id((node) => node.id)
          .distance((link) => (link.kind === "note-note" ? 120 : link.kind === "relation" ? 92 : 74))
          .strength((link) => (link.kind === "note-note" ? 0.25 : 0.5)),
      )
      .force("charge", forceManyBody().strength(-180))
      .force("center", forceCenter(centerX, centerY).strength(0.05))
      .force("collide", forceCollide<GraphNode>().radius((node) => node.radius + 18))
      .alphaDecay(0.04)
      .on("tick", () => {
        setNodes([...simulationNodes]);
        setLinks([...simulationLinks]);
      });

    simulationRef.current = simulation;

    return () => {
      simulation.stop();
      simulationRef.current = null;
    };
  }, [graphData, width, height]);

  useEffect(() => {
    const svg = svgRef.current;
    const container = containerRef.current;
    if (!svg || !container) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      const current = panRef.current;
      const factor = event.deltaY < 0 ? 1.12 : 0.89;
      const k = Math.min(3, Math.max(0.3, current.k * factor));
      const x = mouseX - (mouseX - current.x) * (k / current.k);
      const y = mouseY - (mouseY - current.y) * (k / current.k);
      setPan({ x, y, k });
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, []);

  function toGraph(clientX: number, clientY: number) {
    const rect = svgRef.current?.getBoundingClientRect();
    const current = panRef.current;
    return {
      x: ((clientX - (rect?.left ?? 0)) - current.x) / current.k,
      y: ((clientY - (rect?.top ?? 0)) - current.y) / current.k,
    };
  }

  function handlePointerDown(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    (event.currentTarget as Element).setPointerCapture(event.pointerId);

    if (pointers.current.size === 2) {
      if (draggedNode.current && simulationRef.current) {
        draggedNode.current.fx = null;
        draggedNode.current.fy = null;
        draggedNode.current = null;
        simulationRef.current.alphaTarget(0);
      }
      panStart.current = null;
      const [a, b] = [...pointers.current.values()];
      const rect = svgRef.current?.getBoundingClientRect();
      pinch.current = {
        dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        cx: (a.x + b.x) / 2 - (rect?.left ?? 0),
        cy: (a.y + b.y) / 2 - (rect?.top ?? 0),
        panX: pan.x,
        panY: pan.y,
        k: pan.k,
      };
      return;
    }

    if (event.button !== 0) return;
    panStart.current = {
      x: event.clientX,
      y: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  }

  function handlePointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (pointers.current.has(event.pointerId)) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const rect = svgRef.current?.getBoundingClientRect();
      const cx = (a.x + b.x) / 2 - (rect?.left ?? 0);
      const cy = (a.y + b.y) / 2 - (rect?.top ?? 0);
      const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const start = pinch.current;
      const k = Math.min(3, Math.max(0.3, start.k * (dist / start.dist)));
      setPan({
        x: cx - (cx - start.panX) * (k / start.k),
        y: cy - (cy - start.panY) * (k / start.k),
        k,
      });
      return;
    }

    if (draggedNode.current && simulationRef.current) {
      const point = toGraph(event.clientX, event.clientY);
      draggedNode.current.fx = point.x;
      draggedNode.current.fy = point.y;
      simulationRef.current.alphaTarget(0.2).restart();
      return;
    }
    if (panStart.current) {
      const start = panStart.current;
      setPan({
        x: start.panX + (event.clientX - start.x),
        y: start.panY + (event.clientY - start.y),
        k: panRef.current.k,
      });
    }
  }

  function handlePointerUp(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    panStart.current = null;
    if (draggedNode.current && simulationRef.current) {
      draggedNode.current.fx = null;
      draggedNode.current.fy = null;
      draggedNode.current = null;
      simulationRef.current.alphaTarget(0);
    }
    if ((event.currentTarget as Element).hasPointerCapture(event.pointerId)) {
      (event.currentTarget as Element).releasePointerCapture(event.pointerId);
    }
  }

  function startNodeDrag(event: React.PointerEvent, nodeId: string) {
    event.stopPropagation();
    const node = simulationRef.current
      ?.nodes()
      .find((candidate) => candidate.id === nodeId);
    if (!node || !simulationRef.current) return;
    draggedNode.current = node;
    const point = toGraph(event.clientX, event.clientY);
    node.fx = point.x;
    node.fy = point.y;
    simulationRef.current.alphaTarget(0.2).restart();
    setSelectedId(nodeId);
  }

  function fitView() {
    if (!nodes.length) return;
    const xs = nodes.map((node) => node.x ?? 0);
    const ys = nodes.map((node) => node.y ?? 0);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const graphWidth = Math.max(120, maxX - minX + 120);
    const graphHeight = Math.max(120, maxY - minY + 120);
    const k = Math.min(2.2, Math.max(0.4, Math.min(width / graphWidth, height / graphHeight)));
    setPan({
      x: width / 2 - ((minX + maxX) / 2) * k,
      y: height / 2 - ((minY + maxY) / 2) * k,
      k,
    });
  }

  const selected = useMemo(() => {
    if (!selectedId) return null;
    if (selectedId.startsWith("note:")) {
      const note = notes.find((item) => `note:${item.id}` === selectedId);
      return note ? { kind: "note" as const, note } : null;
    }
    const entity = entities.find((item) => item.id === selectedId);
    return entity ? { kind: "entity" as const, entity } : null;
  }, [selectedId, notes, entities]);

  const hiddenCount = hiddenTypes.size + (showNotes ? 0 : 1);

  return (
    <div className="relative flex h-full min-h-[420px] flex-col overflow-hidden rounded-xl border border-line bg-[#080a10]">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-[#0b0e14] px-3 py-2">
        <span className="flex items-center gap-1.5 text-[10px] text-muted">
          <Crosshair className="h-3.5 w-3.5 text-brand" />
          Карта связей
        </span>
        <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] text-faint">
          {nodes.length} узлов · {links.length} связей
        </span>
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setHiddenTypes(new Set());
              setShowNotes(true);
            }}
            className="rounded border border-brand/20 bg-brand/[0.06] px-1.5 py-0.5 text-[9px] text-brand-soft transition hover:bg-brand/[0.1]"
          >
            сбросить фильтры · {hiddenCount}
          </button>
        )}
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={fitView} className="btn btn-subtle h-7 w-7 p-0" title="Вписать граф">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPan((value) => ({ ...value, k: Math.min(3, value.k * 1.2) }))}
            className="btn btn-subtle h-7 w-7 p-0"
            title="Приблизить"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPan((value) => ({ ...value, k: Math.max(0.3, value.k * 0.83) }))}
            className="btn btn-subtle h-7 w-7 p-0"
            title="Отдалить"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1">
        <div ref={containerRef} className="relative min-w-0 flex-1 overflow-hidden">
          {nodes.length === 0 ? (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center px-6 text-center">
              <Crosshair className="h-8 w-8 text-faint/60" />
              <p className="mt-3 text-[12px] text-muted">Граф пока пуст</p>
              <p className="mt-1 max-w-xs text-[10px] leading-5 text-faint">
                Добавьте заметки, сущности и связи между ними. Узлы появятся здесь
                автоматически.
              </p>
            </div>
          ) : (
            <svg
              ref={svgRef}
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              className="block cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              role="img"
              aria-label="Граф связей исследования"
            >
              <defs>
                <pattern id="graph-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#ffffff" strokeOpacity="0.025" strokeWidth="1" />
                </pattern>
                <radialGradient id="node-glow">
                  <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width={width} height={height} fill="url(#graph-grid)" />
              <g transform={`translate(${pan.x}, ${pan.y}) scale(${pan.k})`}>
                {links.map((link) => {
                  const source = typeof link.source === "object" ? link.source : null;
                  const target = typeof link.target === "object" ? link.target : null;
                  if (!source || !target || source.x == null || target.x == null) return null;
                  const active =
                    selectedId === source.id || selectedId === target.id;
                  return (
                    <line
                      key={link.id}
                      x1={source.x}
                      y1={source.y}
                      x2={target.x}
                      y2={target.y}
                      stroke={
                        active
                          ? "#c4b5fd"
                          : link.kind === "relation"
                            ? "#4b5670"
                            : link.kind === "note-note"
                              ? "#7c5cc4"
                              : "#35405a"
                      }
                      strokeWidth={active ? 1.5 : 0.9}
                      strokeOpacity={active ? 0.8 : 0.55}
                      strokeDasharray={link.kind === "note-entity" ? "3 4" : undefined}
                    />
                  );
                })}

                {nodes.map((node) => {
                  const active = selectedId === node.id || hoveredId === node.id;
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x ?? 0}, ${node.y ?? 0})`}
                      onPointerDown={(event) => startNodeDrag(event, node.id)}
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedId(node.id);
                      }}
                      onPointerEnter={() => setHoveredId(node.id)}
                      onPointerLeave={() => setHoveredId(null)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={node.label}
                    >
                      {active && (
                        <circle r={node.radius + 12} fill="url(#node-glow)" />
                      )}
                      {node.kind === "note" ? (
                        <>
                          <rect
                            x={-node.radius}
                            y={-node.radius}
                            width={node.radius * 2}
                            height={node.radius * 2}
                            rx={2}
                            fill="#0d0f17"
                            stroke={node.color}
                            strokeWidth={active ? 2.2 : 1.6}
                          />
                          <rect
                            x={-2}
                            y={-2}
                            width={4}
                            height={4}
                            rx={0.6}
                            fill={node.color}
                          />
                        </>
                      ) : (
                        <>
                          <circle
                            r={node.radius + 6}
                            fill={node.color}
                            opacity={active ? 0.14 : 0.06}
                          />
                          <circle
                            r={node.radius}
                            fill="#0b0d14"
                            stroke={node.color}
                            strokeWidth={active ? 2.2 : 1.6}
                          />
                          <circle r={2} fill={node.color} />
                        </>
                      )}
                      <text
                        y={node.radius + 11}
                        textAnchor="middle"
                        fontSize={8.5}
                        fill={active ? "#e6e9f2" : "#7e879c"}
                        fontFamily="var(--font-geist-mono), monospace"
                      >
                        {truncate(node.label, 26)}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          )}

          <div className="pointer-events-none absolute bottom-2 left-2 rounded border border-line bg-[#0a0d13]/90 px-2 py-1 font-mono text-[8px] text-faint">
            колесо — масштаб · перетаскивание — панорама · тяните узел
          </div>
        </div>

        <aside className="hidden w-[220px] shrink-0 border-l border-line bg-[#0a0d14] p-3 md:block">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
            Слои
          </p>
          <button
            type="button"
            onClick={() => setShowNotes((value) => !value)}
            className={cn(
              "mt-2 flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-[10px] transition",
              showNotes
                ? "border-line bg-white/[0.03] text-ink"
                : "border-transparent text-faint opacity-60 hover:opacity-100",
            )}
          >
            <span className="h-2 w-2 rotate-45 border border-brand bg-[#0d0f17]" />
            Заметки
            <span className="ml-auto font-mono">{notes.length}</span>
            {showNotes ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          </button>

          <p className="mt-4 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
            Сущности
          </p>
          <div className="mt-2 space-y-0.5">
            {ENTITY_TYPES.map((type) => {
              const count = entities.filter((entity) => entity.type === type).length;
              if (count === 0) return null;
              const hidden = hiddenTypes.has(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() =>
                    setHiddenTypes((current) => {
                      const next = new Set(current);
                      if (next.has(type)) next.delete(type);
                      else next.add(type);
                      return next;
                    })
                  }
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[10px] transition hover:bg-white/[0.03]",
                    hidden ? "text-faint opacity-50" : "text-muted",
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: ENTITY_META[type].color }}
                  />
                  {ENTITY_META[type].label}
                  <span className="ml-auto font-mono text-[9px] text-faint">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 border-t border-line-soft pt-3">
            <p className="text-[9px] leading-5 text-faint">
              Связи строятся из заметок и отношений между сущностями. Нажмите на
              узел, чтобы открыть карточку.
            </p>
          </div>
        </aside>
      </div>

      {selected && (
        <div className="absolute bottom-3 right-3 z-10 w-[280px] rounded-xl border border-line bg-[#0c0f16]/95 p-3 shadow-2xl backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  selected.kind === "note" && "rotate-45 rounded-none border border-brand",
                )}
                style={
                  selected.kind === "entity"
                    ? { backgroundColor: ENTITY_META[selected.entity.type]?.color }
                    : { backgroundColor: "#a78bfa" }
                }
              />
              <p className="truncate text-[11px] font-medium text-ink">
                {selected.kind === "note" ? selected.note.title : selected.entity.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="rounded p-0.5 text-faint hover:text-ink"
              aria-label="Закрыть карточку"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1.5 text-[9.5px] text-faint">
            {selected.kind === "note"
              ? "Заметка"
              : `${ENTITY_META[selected.entity.type]?.label ?? "Сущность"} · риск ${selected.entity.risk}`}
          </p>
          {selected.kind === "entity" && selected.entity.description && (
            <p className="mt-2 line-clamp-3 text-[10px] leading-4 text-muted">
              {selected.entity.description}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              if (selected.kind === "note") onOpenNote?.(selected.note.id);
              else onOpenEntity?.(selected.entity.id);
            }}
            className="btn btn-ghost btn-xs mt-3 w-full"
          >
            {selected.kind === "note" ? (
              <>
                <FileText className="h-3 w-3" /> Открыть заметку
              </>
            ) : (
              <>
                <Eye className="h-3 w-3" /> Открыть карточку
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
