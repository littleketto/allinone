"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Background,
  MarkerType,
  PanOnScrollMode,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import { AlertCircle, ArrowLeft, Loader2, RotateCcw } from "lucide-react";
import { evaluatePrerequisites } from "../parser/prereqParser";
import type {
  DiagramNode,
  ProgramGraphPayload,
  ProgramSummary,
} from "../types";
import { CourseNode } from "./CourseNode";
import { ElectiveNode } from "./ElectiveNode";
import { SemesterHeaderNode } from "./SemesterHeaderNode";
import { DetailPanel } from "./DetailPanel";

const nodeTypes = {
  courseNode: CourseNode,
  electiveNode: ElectiveNode,
  semesterHeader: SemesterHeaderNode,
};

const MAX_CARD_WIDTH = 184;
const MIN_CARD_WIDTH = 82;
const CARD_HEIGHT = 104;
const ROW_GAP = 54;
const ROW_HEIGHT = CARD_HEIGHT + ROW_GAP; // 158
const HEADER_WIDTH = 108;
const HEADER_GAP = 14;

function findChain(
  startId: string,
  edges: ProgramGraphPayload["edges"]
): { ancestors: Set<string>; descendants: Set<string> } {
  const ancestors = new Set<string>();
  const descendants = new Set<string>();

  const upQueue = [startId];
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!;
    for (const e of edges) {
      if (e.target === curr && !ancestors.has(e.source)) {
        ancestors.add(e.source);
        upQueue.push(e.source);
      }
    }
  }

  const downQueue = [startId];
  while (downQueue.length > 0) {
    const curr = downQueue.shift()!;
    for (const e of edges) {
      if (e.source === curr && !descendants.has(e.target)) {
        descendants.add(e.target);
        downQueue.push(e.target);
      }
    }
  }

  return { ancestors, descendants };
}

function formatPlanLabel(period: string): string {
  const cleaned = period.replace(/^Detay\s*/i, "").trim();
  const yearMatch = cleaned.match(/(\d{4}\s*-\s*\d{4}.*)$/);
  return yearMatch ? yearMatch[1].trim() : cleaned;
}

function pickInitialProgram(list: ProgramSummary[]): ProgramSummary | null {
  if (list.length === 0) return null;
  const kktcCen = list.find(
    (p) => p.programCode === "CEN_LS" || p.code.startsWith("CEN_LS_")
  );
  return kktcCen ?? list[0];
}

function DiagramCanvas({
  initialPrograms,
}: {
  initialPrograms: ProgramSummary[];
}) {
  const { setCenter, setViewport } = useReactFlow();
  const canvasWrapperRef = useRef<HTMLDivElement>(null);

  const [programs] = useState<ProgramSummary[]>(initialPrograms);
  const initialPick = useMemo(
    () => pickInitialProgram(initialPrograms),
    [initialPrograms]
  );

  const [selectedFaculty, setSelectedFaculty] = useState<string>(
    initialPick?.facultyName ?? ""
  );
  const [selectedProgramKey, setSelectedProgramKey] = useState<string>(
    initialPick ? `${initialPick.facultyName}::${initialPick.programName}` : ""
  );
  const [selectedProgramId, setSelectedProgramId] = useState<number | null>(
    initialPick?.id ?? null
  );

  const [graph, setGraph] = useState<ProgramGraphPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() => new Set());

  // Load saved completed courses from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem("allinone:completed-courses");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCompletedIds(new Set(parsed));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleCompleted = useCallback((id: string) => {
    setCompletedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      try {
        localStorage.setItem(
          "allinone:completed-courses",
          JSON.stringify(Array.from(next))
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const resetCompleted = useCallback(() => {
    setCompletedIds(new Set());
    try {
      localStorage.removeItem("allinone:completed-courses");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const [canvasSize, setCanvasSize] = useState({ width: 1280, height: 720 });

  useEffect(() => {
    const el = canvasWrapperRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [graph]);

  // Fixed zoom based purely on showing 4 semesters vertically (never zooms out for wide rows)
  const fixedZoom = useMemo(() => {
    const visibleSemCount = Math.min(
      4,
      Math.max(1, graph?.semesters.length ?? 4)
    );
    const neededH = visibleSemCount * ROW_HEIGHT - ROW_GAP;
    return Math.min(1, Math.max(0.75, (canvasSize.height - 28) / neededH));
  }, [canvasSize.height, graph]);

  // Invisible centered bounding box for course cards (excluding semester label badges)
  const layoutMetrics = useMemo(() => {
    const flowW = canvasSize.width / fixedZoom;
    const sideReserve = HEADER_WIDTH + HEADER_GAP + 20;
    const boxWidth = Math.max(520, Math.min(1260, flowW - sideReserve * 2));
    const boxLeft = (flowW - boxWidth) / 2;
    const headerX = Math.max(10, boxLeft - HEADER_WIDTH - HEADER_GAP);
    return { flowW, boxWidth, boxLeft, headerX };
  }, [canvasSize.width, fixedZoom]);

  // Keep viewport anchored at (0, 14) with fixedZoom whenever graph or canvas size changes
  useEffect(() => {
    if (!graph) return;
    const timer = setTimeout(() => {
      setViewport({ x: 0, y: 14, zoom: fixedZoom }, { duration: 0 });
    }, 40);
    return () => clearTimeout(timer);
  }, [graph, fixedZoom, setViewport]);

  // 1. Unique faculties
  const faculties = useMemo(() => {
    const set = new Set<string>();
    for (const p of programs) set.add(p.facultyName);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [programs]);

  // 2. Programs in selected faculty
  const facultyPrograms = useMemo(() => {
    const map = new Map<
      string,
      { key: string; name: string; sample: ProgramSummary }
    >();
    for (const p of programs) {
      if (p.facultyName !== selectedFaculty) continue;
      const key = `${p.facultyName}::${p.programName}`;
      if (!map.has(key)) {
        map.set(key, { key, name: p.programName, sample: p });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, "tr")
    );
  }, [programs, selectedFaculty]);

  // 3. Curriculum periods/years for selected program
  const programPeriods = useMemo(() => {
    return programs
      .filter(
        (p) => `${p.facultyName}::${p.programName}` === selectedProgramKey
      )
      .sort((a, b) => b.planPeriod.localeCompare(a.planPeriod, "tr"));
  }, [programs, selectedProgramKey]);

  const completedSummary = useMemo(() => {
    if (!graph) return { count: 0, credits: 0, remainingCredits: 0 };
    let count = 0;
    let credits = 0;
    let totalCredits = 0;
    for (const n of graph.nodes) {
      const cr = n.data.credits ?? 0;
      totalCredits += cr;
      if (completedIds.has(n.id)) {
        count++;
        credits += cr;
      }
    }
    return {
      count,
      credits,
      remainingCredits: Math.max(0, totalCredits - credits),
    };
  }, [graph, completedIds]);

  const handleFacultyChange = (nextFaculty: string) => {
    setSelectedFaculty(nextFaculty);
    const matching = programs.filter((p) => p.facultyName === nextFaculty);
    if (matching.length > 0) {
      const first = matching[0];
      const nextKey = `${first.facultyName}::${first.programName}`;
      setSelectedProgramKey(nextKey);
      const periods = matching
        .filter((p) => `${p.facultyName}::${p.programName}` === nextKey)
        .sort((a, b) => b.planPeriod.localeCompare(a.planPeriod, "tr"));
      setSelectedProgramId(periods[0]?.id ?? first.id);
    }
  };

  const handleProgramChange = (nextKey: string) => {
    setSelectedProgramKey(nextKey);
    const periods = programs
      .filter((p) => `${p.facultyName}::${p.programName}` === nextKey)
      .sort((a, b) => b.planPeriod.localeCompare(a.planPeriod, "tr"));
    if (periods.length > 0) {
      setSelectedProgramId(periods[0].id);
    }
  };

  const loadProgramGraph = useCallback(async (programId: number) => {
    setLoading(true);
    setError(null);
    setSelectedNodeId(null);
    setFocusMode(false);
    try {
      const res = await fetch(`/api/itu-prereq/programs/${programId}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Diyagram yüklenemedi.");
      }
      const data: ProgramGraphPayload = await res.json();
      setGraph(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Beklenmeyen hata.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedProgramId) {
      loadProgramGraph(selectedProgramId);
    }
  }, [selectedProgramId, loadProgramGraph]);

  const selectedNode: DiagramNode | null = useMemo(() => {
    if (!graph || !selectedNodeId) return null;
    return graph.nodes.find((n) => n.id === selectedNodeId) ?? null;
  }, [graph, selectedNodeId]);

  const chain = useMemo(() => {
    if (!graph || !selectedNodeId || selectedNode?.data.kind !== "course") {
      return null;
    }
    return findChain(selectedNodeId, graph.edges);
  }, [graph, selectedNodeId, selectedNode]);

  // Compute centered positions inside the invisible bounding box; shrink cards only when a row has many courses
  const positionedMap = useMemo(() => {
    const map = new Map<
      string,
      { x: number; y: number; cardWidth: number }
    >();
    if (!graph) return map;

    const bySem = new Map<number, DiagramNode[]>();
    for (const n of graph.nodes) {
      const list = bySem.get(n.data.semester) ?? [];
      list.push(n);
      bySem.set(n.data.semester, list);
    }

    const { boxLeft, boxWidth } = layoutMetrics;

    graph.semesters.forEach((sem, semIdx) => {
      const list = bySem.get(sem) ?? [];
      const count = list.length;
      if (count === 0) return;

      const gap = count >= 10 ? 6 : 10;
      const rawCardW = Math.floor((boxWidth - (count - 1) * gap) / count);
      const cardWidth = Math.min(
        MAX_CARD_WIDTH,
        Math.max(MIN_CARD_WIDTH, rawCardW)
      );
      const rowTotalW = count * cardWidth + (count - 1) * gap;
      const startX = boxLeft + (boxWidth - rowTotalW) / 2;

      list.forEach((n, itemIdx) => {
        map.set(n.id, {
          x: startX + itemIdx * (cardWidth + gap),
          y: semIdx * ROW_HEIGHT,
          cardWidth,
        });
      });
    });

    return map;
  }, [graph, layoutMetrics]);

  const { rfNodes, rfEdges } = useMemo(() => {
    if (!graph) return { rfNodes: [] as Node[], rfEdges: [] as Edge[] };

    const activeSet =
      selectedNodeId && chain
        ? new Set([selectedNodeId, ...chain.ancestors, ...chain.descendants])
        : selectedNodeId
        ? new Set([selectedNodeId])
        : null;

    const semesterCounts = new Map<number, number>();
    const semesterCredits = new Map<number, number>();
    for (const n of graph.nodes) {
      const sem = n.data.semester;
      semesterCounts.set(sem, (semesterCounts.get(sem) ?? 0) + 1);
      semesterCredits.set(
        sem,
        (semesterCredits.get(sem) ?? 0) + (n.data.credits ?? 0)
      );
    }

    const headerNodes: Node[] = graph.semesters.map((sem, idx) => ({
      id: `__sem_${sem}`,
      type: "semesterHeader",
      position: { x: layoutMetrics.headerX, y: idx * ROW_HEIGHT + 28 },
      draggable: false,
      selectable: false,
      focusable: false,
      data: {
        semester: sem,
        count: semesterCounts.get(sem) ?? 0,
        totalCredits: semesterCredits.get(sem) ?? 0,
      },
    }));

    const courseAndElectiveNodes: Node[] = graph.nodes
      .filter((n) => {
        if (!focusMode || !activeSet) return true;
        return activeSet.has(n.id);
      })
      .map((n) => {
        let highlightState:
          | "selected"
          | "ancestor"
          | "descendant"
          | "dimmed"
          | "normal" = "normal";

        if (selectedNodeId) {
          if (n.id === selectedNodeId) {
            highlightState = "selected";
          } else if (chain?.ancestors.has(n.id)) {
            highlightState = "ancestor";
          } else if (chain?.descendants.has(n.id)) {
            highlightState = "descendant";
          } else {
            highlightState = "dimmed";
          }
        }

        const posInfo = positionedMap.get(n.id);
        let isEligible = true;
        let hasPrereqs = false;
        if (n.data.kind === "course") {
          hasPrereqs = Boolean(n.data.prereqAst);
          if (hasPrereqs) {
            isEligible = evaluatePrerequisites(
              n.data.prereqAst,
              completedIds,
              graph.equivalencies
            ).eligible;
          }
        }

        return {
          id: n.id,
          type: n.type,
          position: posInfo ? { x: posInfo.x, y: posInfo.y } : n.position,
          draggable: false,
          data: {
            ...n.data,
            highlightState,
            cardWidth: posInfo?.cardWidth ?? MAX_CARD_WIDTH,
            nodeId: n.id,
            isCompleted: completedIds.has(n.id),
            isEligible,
            hasPrereqs,
            onToggleComplete: toggleCompleted,
          },
        };
      });

    const visibleIds = new Set(courseAndElectiveNodes.map((n) => n.id));

    const styledEdges: Edge[] = graph.edges
      .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
      .map((e) => {
        const isAncestorEdge =
          selectedNodeId &&
          chain &&
          (e.target === selectedNodeId || chain.ancestors.has(e.target)) &&
          (chain.ancestors.has(e.source) || e.source === selectedNodeId);

        const isDescendantEdge =
          selectedNodeId &&
          chain &&
          (e.source === selectedNodeId || chain.descendants.has(e.source)) &&
          (chain.descendants.has(e.target) || e.target === selectedNodeId);

        const isHighlighted = Boolean(isAncestorEdge || isDescendantEdge);
        const isDimmed = Boolean(selectedNodeId && !isHighlighted);

        const stroke = isAncestorEdge
          ? "#f59e0b"
          : isDescendantEdge
          ? "#10b981"
          : e.relation === "OR"
          ? "#a78bfa"
          : "#94a3b8";

        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: "default",
          zIndex: isHighlighted ? 20 : 0,
          animated: Boolean(isHighlighted),
          label: e.relation === "OR" ? "VEYA" : undefined,
          labelStyle: {
            fontSize: 10,
            fontWeight: 700,
            fill: stroke,
            opacity: isDimmed ? 0.1 : isHighlighted ? 1 : 0.45,
          },
          labelBgStyle: {
            fill: "var(--surface)",
            fillOpacity: isHighlighted ? 0.9 : 0.65,
          },
          style: {
            stroke,
            strokeWidth: isHighlighted ? 2.4 : 1.25,
            strokeDasharray: e.relation === "OR" ? "6 4" : undefined,
            opacity: isDimmed ? 0.07 : isHighlighted ? 0.95 : 0.28,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: stroke,
            width: 14,
            height: 14,
          },
        };
      });

    return {
      rfNodes: [...headerNodes, ...courseAndElectiveNodes],
      rfEdges: styledEdges,
    };
  }, [
    graph,
    selectedNodeId,
    chain,
    focusMode,
    positionedMap,
    layoutMetrics.headerX,
    completedIds,
    toggleCompleted,
  ]);

  // Bound panning: strictly locked horizontally (centered) and bounded vertically to semesters
  const translateExtent = useMemo<[[number, number], [number, number]]>(() => {
    const minFlowX = 0;
    const maxFlowX = layoutMetrics.flowW;
    if (rfNodes.length === 0) {
      return [
        [minFlowX, -16],
        [maxFlowX, 900],
      ];
    }
    let maxY = 0;
    for (const n of rfNodes) {
      const h = n.id.startsWith("__sem_") ? 44 : CARD_HEIGHT;
      if (n.position.y + h > maxY) maxY = n.position.y + h;
    }
    return [
      [minFlowX, -16],
      [maxFlowX, maxY + 32],
    ];
  }, [rfNodes, layoutMetrics.flowW]);

  const handleJumpToNode = (nodeId: string) => {
    if (!graph) return;
    const pos = positionedMap.get(nodeId);
    setSelectedNodeId(nodeId);
    if (pos) {
      setCenter(layoutMetrics.flowW / 2, pos.y + 52, {
        zoom: fixedZoom,
        duration: 300,
      });
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Top Toolbar with 3-step Cascading Selector */}
      <div className="flex flex-col gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 sm:px-4">
        <div className="grid grid-cols-[32px_1fr_32px] items-center gap-2">
          <Link
            href="/"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
            title="Ana Panele Dön"
            aria-label="Ana Panele Dön"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-center text-sm font-bold tracking-tight sm:text-base">
            İTÜ Ön Şart Diyagramı
          </h1>
          <div aria-hidden="true" />
        </div>

        {/* Cascading Faculty -> Program -> Curriculum Year Selectors */}
        {programs.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              value={selectedFaculty}
              onChange={(e) => handleFacultyChange(e.target.value)}
              className="w-full truncate rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-medium outline-none focus:border-blue-500"
              aria-label="Fakülte seçin"
            >
              {faculties.map((fac) => (
                <option key={fac} value={fac}>
                  {fac}
                </option>
              ))}
            </select>

            <select
              value={selectedProgramKey}
              onChange={(e) => handleProgramChange(e.target.value)}
              className="w-full truncate rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-medium outline-none focus:border-blue-500"
              aria-label="Bölüm / Program seçin"
            >
              {facultyPrograms.map((fp) => (
                <option key={fp.key} value={fp.key}>
                  {fp.name}
                </option>
              ))}
            </select>

            <select
              value={selectedProgramId ?? ""}
              onChange={(e) => setSelectedProgramId(Number(e.target.value))}
              className="w-full truncate rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-medium outline-none focus:border-blue-500"
              aria-label="Müfredat dönemi seçin"
            >
              {programPeriods.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatPlanLabel(p.planPeriod)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Legend + Stats Bar */}
      {graph && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/70 px-3 py-1.5 text-[11px] text-[var(--text-muted)] sm:px-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-slate-500" />
              VE (Zorunlu)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-violet-500" />
              VEYA (Alternatif)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
              Üst Zincir (Ön Şart)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Alt Zincir (Açtığı Dersler)
            </span>
          </div>
          <div className="flex items-center gap-3">
            {completedIds.size > 0 && (
              <>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Tamamlanan: {completedSummary.count} ders ({completedSummary.credits} Kr)
                </span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  Kalan: {completedSummary.remainingCredits} Kr
                </span>
                <button
                  type="button"
                  onClick={resetCompleted}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:border-red-500/50 hover:text-red-500"
                  title="Tüm tikleri kaldır ve varsayılana sıfırla"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Tikleri Sıfırla</span>
                </button>
                <span className="hidden sm:inline">·</span>
              </>
            )}
            <span className="hidden sm:inline">{graph.stats.totalCompulsory} zorunlu</span>
            <span className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">{graph.stats.totalElectiveSlots} seçmeli havuz</span>
            <span className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">{graph.stats.totalEdges} bağlantı</span>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 border-b border-red-500/20 bg-red-500/10 px-4 py-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Canvas + Detail Panel */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {programs.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-semibold">
              Henüz senkronize edilmiş müfredat yok
            </p>
            <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
              Terminalden <code>npm run sync:all</code> çalıştırarak tüm İTÜ
              programlarını veritabanına aktarabilirsin.
            </p>
          </div>
        ) : loading && !graph ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            <span>Diyagram hazırlanıyor...</span>
          </div>
        ) : (
          <div ref={canvasWrapperRef} className="relative h-full min-w-0 flex-1">
            <ReactFlow
              nodes={rfNodes}
              edges={rfEdges}
              nodeTypes={nodeTypes}
              onNodeClick={(_, node) => {
                if (node.id.startsWith("__sem_")) return;
                setSelectedNodeId((prev) =>
                  prev === node.id ? null : node.id
                );
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setFocusMode(false);
              }}
              minZoom={fixedZoom}
              maxZoom={fixedZoom}
              translateExtent={translateExtent}
              zoomOnScroll={false}
              zoomOnPinch={false}
              zoomOnDoubleClick={false}
              panOnDrag={false}
              panOnScroll
              panOnScrollMode={PanOnScrollMode.Vertical}
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} size={1} />
            </ReactFlow>
          </div>
        )}

        <DetailPanel
          programId={selectedProgramId}
          selectedNode={selectedNode}
          allNodes={graph?.nodes ?? []}
          edges={graph?.edges ?? []}
          completedIds={completedIds}
          equivalencies={graph?.equivalencies}
          focusMode={focusMode}
          onToggleFocusMode={() => setFocusMode((v) => !v)}
          onSelectCourseById={handleJumpToNode}
          onClose={() => {
            setSelectedNodeId(null);
            setFocusMode(false);
          }}
        />
      </div>
    </div>
  );
}

export function PrereqDiagramView({
  initialPrograms,
}: {
  initialPrograms: ProgramSummary[];
}) {
  return (
    <ReactFlowProvider>
      <DiagramCanvas initialPrograms={initialPrograms} />
    </ReactFlowProvider>
  );
}
