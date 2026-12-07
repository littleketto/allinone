"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Background,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  AlertCircle,
  ArrowDownUp,
  ArrowLeft,
  ArrowLeftRight,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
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

type LayoutDirection = "horizontal" | "vertical";

const CARD_WIDTH = 228;
const CARD_HEIGHT = 102;

const H_COL_GAP = 42;
const H_COL_WIDTH = CARD_WIDTH + H_COL_GAP; // 270
const H_ROW_GAP = 14;
const H_TOP_OFFSET = 48;

const V_ROW_GAP = 56;
const V_ROW_HEIGHT = CARD_HEIGHT + V_ROW_GAP; // 158
const V_COL_GAP = 16;
const V_LEFT_OFFSET = 128;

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

  const [programs, setPrograms] = useState<ProgramSummary[]>(initialPrograms);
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
  const [layoutDir, setLayoutDir] = useState<LayoutDirection>("horizontal");

  const [graph, setGraph] = useState<ProgramGraphPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const [fixedZoom, setFixedZoom] = useState(1);

  // Frame exactly 4 semesters at a comfortable, large readable size
  const frameFourSemesters = useCallback(
    (dir: LayoutDirection, currentGraph: ProgramGraphPayload) => {
      const rect = canvasWrapperRef.current?.getBoundingClientRect();
      const width = rect?.width || 1280;
      const height = rect?.height || 720;

      const semCounts = new Map<number, number>();
      for (const n of currentGraph.nodes) {
        semCounts.set(n.data.semester, (semCounts.get(n.data.semester) ?? 0) + 1);
      }
      const maxPerSem = Math.max(1, ...Array.from(semCounts.values()));
      const visibleSemCount = Math.min(4, Math.max(1, currentGraph.semesters.length));
      const pad = 32;

      let zoom = 1;
      if (dir === "horizontal") {
        // Fit 4 semester columns horizontally and the tallest column vertically
        const neededW = visibleSemCount * H_COL_WIDTH - H_COL_GAP;
        const neededH =
          H_TOP_OFFSET + maxPerSem * CARD_HEIGHT + (maxPerSem - 1) * H_ROW_GAP;
        const zoomX = (width - pad) / neededW;
        const zoomY = (height - pad) / neededH;
        zoom = Math.min(1.12, Math.max(0.72, Math.min(zoomX, zoomY)));
      } else {
        // Fit exactly 4 semester rows vertically so cards stay large and readable
        const neededH = visibleSemCount * V_ROW_HEIGHT - V_ROW_GAP;
        const zoomY = (height - pad) / neededH;
        zoom = Math.min(1.12, Math.max(0.85, zoomY));
      }

      setFixedZoom(zoom);
      setViewport({ x: 16, y: 16, zoom }, { duration: 0 });
    },
    [setViewport]
  );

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

  const activeProgram = useMemo(
    () => programs.find((p) => p.id === selectedProgramId) ?? null,
    [programs, selectedProgramId]
  );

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

  // Reframe to 4 readable semesters + full cross-axis whenever graph or layout direction changes
  useEffect(() => {
    if (!graph) return;
    const timer = setTimeout(() => frameFourSemesters(layoutDir, graph), 60);
    return () => clearTimeout(timer);
  }, [graph, layoutDir, frameFourSemesters]);

  const handleSyncCurrentProgram = async () => {
    setSyncing(true);
    setError(null);
    try {
      const payload =
        activeProgram?.facultyId && activeProgram?.programCode
          ? {
              facultyId: activeProgram.facultyId,
              facultyName: activeProgram.facultyName,
              planType: activeProgram.planType,
              programCode: activeProgram.programCode,
              programName: activeProgram.programName,
              language: activeProgram.language,
            }
          : undefined;

      const res = await fetch("/api/itu-prereq/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload ? JSON.stringify(payload) : undefined,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "İTÜ ÖBS senkronizasyonu başarısız.");
      }

      const listRes = await fetch("/api/itu-prereq/programs");
      const listData = await listRes.json();
      const updatedPrograms: ProgramSummary[] = listData.programs ?? [];
      setPrograms(updatedPrograms);

      if (selectedProgramId) {
        await loadProgramGraph(selectedProgramId);
      } else {
        const pick = pickInitialProgram(updatedPrograms);
        if (pick) {
          setSelectedFaculty(pick.facultyName);
          setSelectedProgramKey(`${pick.facultyName}::${pick.programName}`);
          setSelectedProgramId(pick.id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Senkronizasyon hatası.");
    } finally {
      setSyncing(false);
    }
  };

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

  // Compute dynamic positions for either horizontal (left->right) or vertical (top->bottom)
  const positionedMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    if (!graph) return map;

    const bySem = new Map<number, DiagramNode[]>();
    for (const n of graph.nodes) {
      const list = bySem.get(n.data.semester) ?? [];
      list.push(n);
      bySem.set(n.data.semester, list);
    }

    graph.semesters.forEach((sem, semIdx) => {
      const list = bySem.get(sem) ?? [];
      list.forEach((n, itemIdx) => {
        if (layoutDir === "horizontal") {
          map.set(n.id, {
            x: semIdx * H_COL_WIDTH,
            y: H_TOP_OFFSET + itemIdx * (CARD_HEIGHT + H_ROW_GAP),
          });
        } else {
          map.set(n.id, {
            x: V_LEFT_OFFSET + itemIdx * (CARD_WIDTH + V_COL_GAP),
            y: semIdx * V_ROW_HEIGHT,
          });
        }
      });
    });

    return map;
  }, [graph, layoutDir]);

  const { rfNodes, rfEdges } = useMemo(() => {
    if (!graph) return { rfNodes: [] as Node[], rfEdges: [] as Edge[] };

    const activeSet =
      selectedNodeId && chain
        ? new Set([selectedNodeId, ...chain.ancestors, ...chain.descendants])
        : selectedNodeId
        ? new Set([selectedNodeId])
        : null;

    const semesterCounts = new Map<number, number>();
    for (const n of graph.nodes) {
      const sem = n.data.semester;
      semesterCounts.set(sem, (semesterCounts.get(sem) ?? 0) + 1);
    }

    const headerNodes: Node[] = graph.semesters.map((sem, idx) => ({
      id: `__sem_${sem}`,
      type: "semesterHeader",
      position:
        layoutDir === "horizontal"
          ? { x: idx * H_COL_WIDTH, y: 0 }
          : { x: 0, y: idx * V_ROW_HEIGHT + 30 },
      draggable: false,
      selectable: false,
      focusable: false,
      data: {
        semester: sem,
        count: semesterCounts.get(sem) ?? 0,
        direction: layoutDir,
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

        return {
          id: n.id,
          type: n.type,
          position: positionedMap.get(n.id) ?? n.position,
          draggable: false,
          data: { ...n.data, highlightState, direction: layoutDir },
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
          ? "#8b5cf6"
          : "#64748b";

        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: "smoothstep",
          animated: Boolean(isHighlighted),
          label: e.relation === "OR" ? "VEYA" : undefined,
          labelStyle: {
            fontSize: 10,
            fontWeight: 700,
            fill: stroke,
          },
          labelBgStyle: {
            fill: "var(--surface)",
            fillOpacity: 0.9,
          },
          style: {
            stroke,
            strokeWidth: isHighlighted ? 2.5 : 1.6,
            strokeDasharray: e.relation === "OR" ? "6 4" : undefined,
            opacity: isDimmed ? 0.12 : isHighlighted ? 1 : 0.65,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: stroke,
            width: 16,
            height: 16,
          },
        };
      });

    return {
      rfNodes: [...headerNodes, ...courseAndElectiveNodes],
      rfEdges: styledEdges,
    };
  }, [graph, selectedNodeId, chain, focusMode, layoutDir, positionedMap]);

  // Bound panning so the user cannot scroll into infinite empty space
  const translateExtent = useMemo<[[number, number], [number, number]]>(() => {
    if (rfNodes.length === 0) {
      return [
        [-40, -40],
        [1400, 900],
      ];
    }
    let maxX = 0;
    let maxY = 0;
    for (const n of rfNodes) {
      const w = n.id.startsWith("__sem_") && layoutDir === "vertical" ? 112 : CARD_WIDTH;
      const h = n.id.startsWith("__sem_") ? 44 : CARD_HEIGHT;
      if (n.position.x + w > maxX) maxX = n.position.x + w;
      if (n.position.y + h > maxY) maxY = n.position.y + h;
    }
    return [
      [-32, -32],
      [maxX + 48, maxY + 48],
    ];
  }, [rfNodes, layoutDir]);

  const searchMatches = useMemo(() => {
    if (!graph || !searchQuery.trim()) return [];
    const q = searchQuery.trim().toLowerCase();
    return graph.nodes
      .filter((n) => {
        if (n.data.kind === "course") {
          return (
            n.data.code.toLowerCase().includes(q) ||
            n.data.title.toLowerCase().includes(q)
          );
        }
        return n.data.groupName.toLowerCase().includes(q);
      })
      .slice(0, 8);
  }, [graph, searchQuery]);

  const handleJumpToNode = (nodeId: string) => {
    if (!graph) return;
    const pos = positionedMap.get(nodeId);
    setSelectedNodeId(nodeId);
    setSearchOpen(false);
    setSearchQuery("");
    if (pos) {
      setCenter(pos.x + 116, pos.y + 43, {
        zoom: fixedZoom,
        duration: 300,
      });
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Top Toolbar with 3-step Cascading Selector */}
      <div className="flex flex-col gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
              title="Ana Panele Dön"
              aria-label="Ana Panele Dön"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-tight sm:text-base">
                İTÜ Ön Şart Diyagramı
              </h1>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {activeProgram
                  ? `${activeProgram.facultyName} · ${activeProgram.programName}`
                  : `${programs.length} müfredat planı yüklü`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Layout Direction Switcher (Horizontal <-> Vertical) */}
            <div
              className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5"
              role="group"
              aria-label="Dallanma yönü"
            >
              <button
                onClick={() => setLayoutDir("horizontal")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  layoutDir === "horizontal"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
                title="Soldan sağa (Yatay)"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Yatay</span>
              </button>
              <button
                onClick={() => setLayoutDir("vertical")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  layoutDir === "vertical"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
                title="Yukarıdan aşağıya (Dikey)"
              >
                <ArrowDownUp className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dikey</span>
              </button>
            </div>

            {/* Course Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Ders ara (kod veya ad)..."
                className="w-40 rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-7 text-xs outline-none focus:border-blue-500 sm:w-52"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSearchOpen(false);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {searchOpen && searchMatches.length > 0 && (
                <div className="absolute right-0 top-full z-40 mt-1 w-72 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
                  {searchMatches.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => handleJumpToNode(n.id)}
                      className="flex w-full items-center justify-between gap-2 border-b border-[var(--border)]/60 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-[var(--surface-muted)]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold">
                          {n.data.kind === "course" ? n.data.code : "Seçmeli"}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          {n.data.kind === "course"
                            ? n.data.title
                            : n.data.groupName}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                        {n.data.semester}. Y.
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={handleSyncCurrentProgram}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              <span>{syncing ? "Güncelleniyor..." : "Bölümü Güncelle"}</span>
            </button>
          </div>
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
          <div className="hidden items-center gap-3 sm:flex">
            <span>{graph.stats.totalCompulsory} zorunlu</span>
            <span>·</span>
            <span>{graph.stats.totalElectiveSlots} seçmeli havuz</span>
            <span>·</span>
            <span>{graph.stats.totalEdges} bağlantı</span>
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
        {programs.length === 0 && !syncing ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-semibold">
              Henüz senkronize edilmiş müfredat yok
            </p>
            <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
              Yukarıdaki &quot;Bölümü Güncelle&quot; butonuna basarak veya
              terminalden <code>npm run sync:all</code> çalıştırarak tüm İTÜ
              programlarını çekebilirsin.
            </p>
            <button
              onClick={handleSyncCurrentProgram}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              İTÜ ÖBS&apos;den Şimdi Çek
            </button>
          </div>
        ) : loading && !graph ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            <span>Diyagram hazırlanıyor...</span>
          </div>
        ) : (
          <div ref={canvasWrapperRef} className="relative h-full min-w-0 flex-1">
            <ReactFlow
              key={layoutDir}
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
                setSearchOpen(false);
              }}
              minZoom={fixedZoom}
              maxZoom={fixedZoom}
              translateExtent={translateExtent}
              zoomOnScroll={false}
              zoomOnPinch={false}
              zoomOnDoubleClick={false}
              panOnScroll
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
