"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpLeft,
  Focus,
  Layers,
  Search,
  X,
} from "lucide-react";
import type {
  DiagramCourseNodeData,
  DiagramEdge,
  DiagramElectiveNodeData,
  DiagramNode,
} from "../types";

interface DetailPanelProps {
  selectedNode: DiagramNode | null;
  allNodes: DiagramNode[];
  edges: DiagramEdge[];
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onSelectCourseById: (id: string) => void;
  onClose: () => void;
}

export function DetailPanel({
  selectedNode,
  allNodes,
  edges,
  focusMode,
  onToggleFocusMode,
  onSelectCourseById,
  onClose,
}: DetailPanelProps) {
  const [electiveSearch, setElectiveSearch] = useState("");

  const nodeTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of allNodes) {
      if (n.data.kind === "course") {
        map.set(n.id, n.data.title);
      }
    }
    return map;
  }, [allNodes]);

  if (!selectedNode) return null;

  const isElective = selectedNode.data.kind === "elective";

  if (isElective) {
    const data = selectedNode.data as DiagramElectiveNodeData;
    const filtered = data.courses.filter((c) => {
      const q = electiveSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        c.courseCode.toLowerCase().includes(q) ||
        c.courseTitle.toLowerCase().includes(q)
      );
    });

    return (
      <div className="fixed inset-x-0 bottom-0 z-30 flex max-h-[65vh] flex-col rounded-t-2xl border-t border-[var(--border)] bg-[var(--surface)] shadow-2xl lg:static lg:h-full lg:max-h-none lg:w-96 lg:shrink-0 lg:rounded-none lg:border-l lg:border-t-0 lg:shadow-none">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] p-4">
          <div className="min-w-0">
            <div className="mb-1 inline-flex items-center gap-1 rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
              <Layers className="h-3 w-3" />
              {data.semester}. Yarıyıl Seçmeli Havuzu
            </div>
            <h3 className="text-sm font-bold leading-snug">{data.groupName}</h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {data.courseCount} ders listeleniyor
              {data.credits !== null ? ` · ${data.credits} Kredi` : ""}
              {data.ects !== null ? ` · ${data.ects} AKTS` : ""}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
            aria-label="Paneli kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[var(--border)] p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={electiveSearch}
              onChange={(e) => setElectiveSearch(e.target.value)}
              placeholder="Havuz içinde ders ara (kod veya ad)..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              Eşleşen seçmeli ders bulunamadı.
            </div>
          ) : (
            filtered.map((c) => (
              <div
                key={c.courseCode}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {c.courseCode}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {c.credits !== null ? `${c.credits} Kr` : ""}
                    {c.ects !== null ? ` · ${c.ects} AKTS` : ""}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-[var(--text)]">
                  {c.courseTitle}
                </div>
                {c.rawPrereqText && (
                  <div className="mt-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-300">
                    <span className="font-semibold">Ön Şart:</span>{" "}
                    {c.rawPrereqText}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // Compulsory course detail
  const data = selectedNode.data as DiagramCourseNodeData;
  const incoming = edges.filter((e) => e.target === data.code);
  const outgoing = edges.filter((e) => e.source === data.code);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex max-h-[60vh] flex-col rounded-t-2xl border-t border-[var(--border)] bg-[var(--surface)] shadow-2xl lg:static lg:h-full lg:max-h-none lg:w-96 lg:shrink-0 lg:rounded-none lg:border-l lg:border-t-0 lg:shadow-none">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] p-4">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <span className="rounded-md bg-blue-600/15 px-2 py-0.5 text-xs font-bold text-blue-700 dark:text-blue-300">
              {data.code}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {data.semester}. Yarıyıl
            </span>
          </div>
          <h3 className="text-sm font-bold leading-snug">{data.title}</h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {data.credits !== null ? `${data.credits} Kredi` : "Kredi belirtilmemiş"}
            {data.ects !== null ? ` · ${data.ects} AKTS` : ""}
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
          aria-label="Paneli kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-[var(--border)] p-3">
        <button
          onClick={onToggleFocusMode}
          className={`flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
            focusMode
              ? "border-blue-600 bg-blue-600 text-white"
              : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface-muted)]"
          }`}
        >
          <Focus className="h-3.5 w-3.5" />
          {focusMode
            ? "Odak Modu Açık (Tüm Dersleri Göster)"
            : "Sadece Bu Dersin Zincirine Odaklan"}
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Raw OBS prerequisite text */}
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            İTÜ ÖBS Ön Şart Kuralı
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed">
            {data.rawPrereqText || (
              <span className="text-[var(--text-muted)]">
                Bu dersin tanımlı ön şartı bulunmuyor.
              </span>
            )}
          </div>
        </div>

        {/* Direct Prerequisites */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <ArrowUpLeft className="h-3.5 w-3.5" />
            Doğrudan Ön Şartları ({incoming.length})
          </div>
          {incoming.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Müfredat içi doğrudan ön şart yok.
            </p>
          ) : (
            <div className="space-y-1.5">
              {incoming.map((edge) => (
                <button
                  key={edge.id}
                  onClick={() => onSelectCourseById(edge.source)}
                  className="flex w-full items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-left transition-colors hover:bg-amber-500/15"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{edge.source}</div>
                    <div className="truncate text-[11px] text-[var(--text-muted)]">
                      {nodeTitleMap.get(edge.source) || ""}
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    {edge.relation === "OR" ? "VEYA" : `MIN ${edge.minGrade || "DD"}`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Direct Unlocks */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <ArrowDownRight className="h-3.5 w-3.5" />
            Açtığı Dersler ({outgoing.length})
          </div>
          {outgoing.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Bu ders başka bir zorunlu dersin doğrudan ön şartı değil.
            </p>
          ) : (
            <div className="space-y-1.5">
              {outgoing.map((edge) => (
                <button
                  key={edge.id}
                  onClick={() => onSelectCourseById(edge.target)}
                  className="flex w-full items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-left transition-colors hover:bg-emerald-500/15"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{edge.target}</div>
                    <div className="truncate text-[11px] text-[var(--text-muted)]">
                      {nodeTitleMap.get(edge.target) || ""}
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                    Git →
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
