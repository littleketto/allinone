"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpLeft,
  CheckCircle2,
  Filter,
  Focus,
  Layers,
  Loader2,
  Lock,
  Search,
  X,
} from "lucide-react";
import { evaluatePrerequisites } from "../parser/prereqParser";
import type {
  DiagramCourseNodeData,
  DiagramEdge,
  DiagramElectiveNodeData,
  DiagramNode,
  ElectiveCourseItem,
} from "../types";

interface DetailPanelProps {
  programId: number | null;
  selectedNode: DiagramNode | null;
  allNodes: DiagramNode[];
  edges: DiagramEdge[];
  completedIds: Set<string>;
  equivalencies?: Record<string, string[]>;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onSelectCourseById: (id: string) => void;
  onClose: () => void;
}

export function DetailPanel({
  programId,
  selectedNode,
  allNodes,
  edges,
  completedIds,
  equivalencies,
  focusMode,
  onToggleFocusMode,
  onSelectCourseById,
  onClose,
}: DetailPanelProps) {
  const [electiveSearch, setElectiveSearch] = useState("");
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [lazyElectives, setLazyElectives] = useState<
    ElectiveCourseItem[] | null
  >(null);
  const [loadingElectives, setLoadingElectives] = useState(false);

  const isElective = selectedNode?.data.kind === "elective";
  const electiveData = isElective
    ? (selectedNode.data as DiagramElectiveNodeData)
    : null;

  useEffect(() => {
    setElectiveSearch("");
    setLazyElectives(null);
    setLoadingElectives(false);

    if (!electiveData || !programId) return;
    if (electiveData.courses.length > 0) return;

    let cancelled = false;
    setLoadingElectives(true);
    fetch(
      `/api/itu-prereq/electives?programId=${programId}&groupCode=${encodeURIComponent(
        electiveData.groupCode
      )}`
    )
      .then((res) => res.json())
      .then((body) => {
        if (!cancelled && Array.isArray(body.courses)) {
          setLazyElectives(body.courses);
        }
      })
      .catch(() => {
        if (!cancelled) setLazyElectives([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingElectives(false);
      });

    return () => {
      cancelled = true;
    };
  }, [programId, electiveData]);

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

  if (isElective && electiveData) {
    const activeCourses =
      electiveData.courses.length > 0
        ? electiveData.courses
        : lazyElectives ?? [];

    const evaluatedCourses = activeCourses.map((c) => {
      const evaluation = evaluatePrerequisites(
        c.prereqAst,
        completedIds,
        equivalencies
      );
      return {
        ...c,
        eligible: evaluation.eligible,
      };
    });

    const eligibleCount = evaluatedCourses.filter((c) => c.eligible).length;

    const filtered = evaluatedCourses.filter((c) => {
      if (onlyEligible && !c.eligible) return false;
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
              {electiveData.semester}. Yarıyıl Seçmeli Havuzu
            </div>
            <h3 className="text-sm font-bold leading-snug">
              {electiveData.groupName}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {loadingElectives
                ? "İTÜ ÖBS'den yükleniyor..."
                : `${activeCourses.length} ders · ${eligibleCount} alınabilir`}
              {electiveData.credits !== null
                ? ` · ${electiveData.credits} Kredi`
                : ""}
              {electiveData.ects !== null ? ` · ${electiveData.ects} AKTS` : ""}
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

        <div className="space-y-2 border-b border-[var(--border)] p-3">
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

          <button
            type="button"
            onClick={() => setOnlyEligible((v) => !v)}
            className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              onlyEligible
                ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5" />
              Sadece alabileceklerimi göster
            </span>
            <span className="rounded bg-[var(--surface)]/80 px-1.5 py-0.5 text-[10px] font-bold">
              {eligibleCount}/{activeCourses.length}
            </span>
          </button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {loadingElectives ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              <span>Havuz dersleri İTÜ ÖBS&apos;den çekiliyor...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              {onlyEligible && activeCourses.length > 0
                ? "Şu anki tikli derslerinize göre bu havuzdan alınabilir ders bulunamadı."
                : "Eşleşen seçmeli ders bulunamadı."}
            </div>
          ) : (
            filtered.map((c) => (
              <div
                key={c.courseCode}
                className={`rounded-xl border p-3 transition-colors ${
                  c.eligible
                    ? "border-[var(--border)] bg-[var(--bg)]/60"
                    : "border-[var(--border)]/60 bg-[var(--bg)]/30 opacity-65"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {c.courseCode}
                    </span>
                    {c.eligible ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Alınabilir
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        <Lock className="h-2.5 w-2.5" />
                        Ön şart eksik
                      </span>
                    )}
                  </div>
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
                    {edge.relation === "OR"
                      ? "VEYA"
                      : `MIN ${edge.minGrade || "DD"}`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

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
