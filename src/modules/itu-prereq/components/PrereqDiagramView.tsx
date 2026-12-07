"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  AlertCircle,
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
  const cleaned = period
    .replace(/^Detay\s*/i, "")
    .replace(/Bilgisayar Mühendisliği.*?(\(KKTC\))/i, "")
    .trim();
  return cleaned || period;
}

function DiagramCanvas({
  initialPrograms,
}: {
  initialPrograms: ProgramSummary[];
}) {
  const { setCenter, fitView } = useReactFlow();

  const [programs, setPrograms] = useState<ProgramSummary[]>(initialPrograms);
  const [selectedProgramId, setSelectedProgramId] = useState<number | null>(
    initialPrograms[0]?.id ?? null
  );
  const [graph, setGraph] = useState<ProgramGraphPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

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
      setTimeout(() => fitView({ padding: 0.14, duration: 300 }), 80);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Beklenmeyen hata.");
    } finally {
      setLoading(false);
    }
  }, [fitView]);

  useEffect(() => {
    if (selectedProgramId) {
      loadProgramGraph(selectedProgramId);
    }
  }, [selectedProgramId, loadProgramGraph]);

  const handleSync = async () => {
    setSyncing(true);
    setError(null);
    try {
      const res = await fetch("/api/itu-prereq/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "İTÜ ÖBS senkronizasyonu başarısız.");
      }

      const listRes = await fetch("/api/itu-prereq/programs");
      const listData = await listRes.json();
      const updatedPrograms: ProgramSummary[] = listData.programs ?? [];
      setPrograms(updatedPrograms);

      const nextId =
        selectedProgramId &&
        updatedPrograms.some((p) => p.id === selectedProgramId)
          ? selectedProgramId
          : updatedPrograms[0]?.id ?? null;

      setSelectedProgramId(nextId);
      if (nextId) {
        await loadProgramGraph(nextId);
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

  const { rfNodes, rfEdges } = useMemo(() => {
    if (!graph) return { rfNodes: [] as Node[], rfEdges: [] as Edge[] };

    const activeSet =
      selectedNodeId && chain
        ? new Set([selectedNodeId, ...chain.ancestors, ...chain.descendants])
        : selectedNodeId
        ? new Set([selectedNodeId])
        : null;

    // Semester column headers
    const semesterCounts = new Map<number, number>();
    for (const n of graph.nodes) {
      const sem = n.data.semester;
      semesterCounts.set(sem, (semesterCounts.get(sem) ?? 0) + 1);
    }

    const headerNodes: Node[] = graph.semesters.map((sem, idx) => ({
      id: `__sem_${sem}`,
      type: "semesterHeader",
      position: { x: idx * 280, y: 0 },
      draggable: false,
      selectable: false,
      focusable: false,
      data: { semester: sem, count: semesterCounts.get(sem) ?? 0 },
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
          position: n.position,
          draggable: false,
          data: { ...n.data, highlightState },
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
            fontSize: 9,
            fontWeight: 700,
            fill: stroke,
          },
          labelBgStyle: {
            fill: "var(--surface)",
            fillOpacity: 0.9,
          },
          style: {
            stroke,
            strokeWidth: isHighlighted ? 2.5 : 1.5,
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
  }, [graph, selectedNodeId, chain, focusMode]);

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
    const node = graph.nodes.find((n) => n.id === nodeId);
    setSelectedNodeId(nodeId);
    setSearchOpen(false);
    setSearchQuery("");
    if (node) {
      setCenter(node.position.x + 118, node.position.y + 56, {
        zoom: 1.05,
        duration: 350,
      });
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div>
            <h1 className="text-sm font-bold tracking-tight sm:text-base">
              İTÜ Ön Şart Diyagramı
            </h1>
            <p className="hidden text-[11px] text-[var(--text-muted)] sm:block">
              Bilgisayar Mühendisliği (%100 İngilizce) — İTÜ-KKTC
            </p>
          </div>

          {programs.length > 0 && (
            <select
              value={selectedProgramId ?? ""}
              onChange={(e) => setSelectedProgramId(Number(e.target.value))}
              className="max-w-[260px] truncate rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-medium outline-none focus:border-blue-500 sm:max-w-[320px]"
              aria-label="Müfredat dönemi seçin"
            >
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatPlanLabel(p.planPeriod)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
              placeholder="Ders ara (örn. CEN 202)..."
              className="w-44 rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-7 text-xs outline-none focus:border-blue-500 sm:w-56"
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
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
            />
            <span>{syncing ? "Çekiliyor..." : "İTÜ'den Güncelle"}</span>
          </button>
        </div>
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
              Yukarıdaki &quot;İTÜ&apos;den Güncelle&quot; butonuna basarak
              İTÜ-KKTC Bilgisayar Mühendisliği müfredatlarını ve ön şartlarını
              canlı olarak çekebilirsin.
            </p>
            <button
              onClick={handleSync}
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
          <div className="relative h-full min-w-0 flex-1">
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
                setSearchOpen(false);
              }}
              fitView
              fitViewOptions={{ padding: 0.14 }}
              minZoom={0.25}
              maxZoom={1.6}
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} size={1} />
              <Controls showInteractive={false} />
              <MiniMap
                className="hidden sm:block"
                pannable
                zoomable
                nodeStrokeWidth={2}
              />
            </ReactFlow>
          </div>
        )}

        <DetailPanel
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
