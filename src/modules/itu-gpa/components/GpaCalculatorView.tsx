"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  RotateCcw,
} from "lucide-react";
import type { ElectiveCourseItem } from "@/modules/itu-prereq/types";
import {
  calculateGpaSummary,
  CHRONOLOGICAL_TERMS,
  formatCredits,
  formatGpa,
} from "../engine/gpaCalculator";
import type {
  CourseGradeEntry,
  CurriculumCourseItem,
  CustomCourseEntry,
  GpaSnapshot,
  PersistedGpaState,
  ProgramCurriculumPayload,
  ProgramSummary,
  TermId,
} from "../types";
import { CoursePickerModal } from "./CoursePickerModal";
import { ElectivePickerModal } from "./ElectivePickerModal";
import { SemesterSection } from "./SemesterSection";
import { SummarySidebar } from "./SummarySidebar";

const LAST_PROGRAM_KEY = "allinone:gpa:last-program";

function storageKeyForProgram(programId: number): string {
  return `allinone:gpa:v1:${programId}`;
}

function snapshotsKeyForProgram(programId: number): string {
  return `allinone:gpa:snapshots:v1:${programId}`;
}

function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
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

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function GpaCalculatorView({
  initialPrograms,
}: {
  initialPrograms: ProgramSummary[];
}) {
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

  const [curriculum, setCurriculum] = useState<ProgramCurriculumPayload | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [entries, setEntries] = useState<Record<string, CourseGradeEntry>>({});
  const [customCourses, setCustomCourses] = useState<CustomCourseEntry[]>([]);
  const [snapshots, setSnapshots] = useState<GpaSnapshot[]>([]);
  const [activeSnapshotId, setActiveSnapshotId] = useState<string | null>(null);
  const [hydratedProgramId, setHydratedProgramId] = useState<number | null>(null);

  // Elective modal state + in-memory cache per program
  const [electivePickerTarget, setElectivePickerTarget] =
    useState<CurriculumCourseItem | null>(null);
  const [electiveCache, setElectiveCache] = useState<
    Record<string, ElectiveCourseItem[]>
  >({});

  // Real ITU course picker modal state (for adding/replacing extra courses)
  const [coursePickerTarget, setCoursePickerTarget] = useState<{
    termId: TermId;
    termLabel: string;
    replaceCustomId?: string;
  } | null>(null);

  // Restore last selected program from localStorage once on mount
  useEffect(() => {
    try {
      const savedIdRaw = localStorage.getItem(LAST_PROGRAM_KEY);
      if (!savedIdRaw) return;
      const savedId = Number(savedIdRaw);
      const match = programs.find((p) => p.id === savedId);
      if (match) {
        setSelectedFaculty(match.facultyName);
        setSelectedProgramKey(`${match.facultyName}::${match.programName}`);
        setSelectedProgramId(match.id);
      }
    } catch {
      // Ignore storage errors
    }
  }, [programs]);

  // Derived 3-step selector options (same structure as itu-prereq)
  const faculties = useMemo(() => {
    const set = new Set<string>();
    for (const p of programs) set.add(p.facultyName);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [programs]);

  const programsInFaculty = useMemo(() => {
    const map = new Map<string, { key: string; name: string }>();
    for (const p of programs) {
      if (p.facultyName !== selectedFaculty) continue;
      const key = `${p.facultyName}::${p.programName}`;
      if (!map.has(key)) {
        map.set(key, { key, name: p.programName });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, "tr")
    );
  }, [programs, selectedFaculty]);

  const plansForProgram = useMemo(() => {
    return programs.filter(
      (p) => `${p.facultyName}::${p.programName}` === selectedProgramKey
    );
  }, [programs, selectedProgramKey]);

  const handleFacultyChange = (nextFaculty: string) => {
    setSelectedFaculty(nextFaculty);
    const first = programs.find((p) => p.facultyName === nextFaculty);
    if (first) {
      setSelectedProgramKey(`${first.facultyName}::${first.programName}`);
      setSelectedProgramId(first.id);
    }
  };

  const handleProgramKeyChange = (nextKey: string) => {
    setSelectedProgramKey(nextKey);
    const first = programs.find(
      (p) => `${p.facultyName}::${p.programName}` === nextKey
    );
    if (first) {
      setSelectedProgramId(first.id);
    }
  };

  // Load curriculum when selectedProgramId changes
  useEffect(() => {
    if (!selectedProgramId) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    setElectiveCache({});

    // Load persisted grades for this program
    try {
      localStorage.setItem(LAST_PROGRAM_KEY, String(selectedProgramId));
      const raw = localStorage.getItem(storageKeyForProgram(selectedProgramId));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedGpaState>;
        setEntries(parsed.entries && typeof parsed.entries === "object" ? parsed.entries : {});
        setCustomCourses(
          Array.isArray(parsed.customCourses) ? parsed.customCourses : []
        );
      } else {
        setEntries({});
        setCustomCourses([]);
      }

      const snapRaw = localStorage.getItem(
        snapshotsKeyForProgram(selectedProgramId)
      );
      if (snapRaw) {
        const parsedSnaps = JSON.parse(snapRaw);
        setSnapshots(Array.isArray(parsedSnaps) ? parsedSnaps : []);
      } else {
        setSnapshots([]);
      }
      setActiveSnapshotId(null);
    } catch {
      setEntries({});
      setCustomCourses([]);
      setSnapshots([]);
      setActiveSnapshotId(null);
    }
    setHydratedProgramId(selectedProgramId);

    fetch(`/api/itu-gpa/programs/${selectedProgramId}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Müfredat yüklenemedi.");
        }
        return res.json();
      })
      .then((data: ProgramCurriculumPayload) => {
        if (cancelled) return;
        setCurriculum(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Bir hata oluştu.");
        setCurriculum(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProgramId]);

  // Auto-persist entries and customCourses whenever they change
  useEffect(() => {
    if (!selectedProgramId || hydratedProgramId !== selectedProgramId) return;
    try {
      const payload: PersistedGpaState = {
        version: 1,
        programId: selectedProgramId,
        entries,
        customCourses,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(
        storageKeyForProgram(selectedProgramId),
        JSON.stringify(payload)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedProgramId, hydratedProgramId, entries, customCourses]);

  // Auto-persist snapshots whenever they change
  useEffect(() => {
    if (!selectedProgramId || hydratedProgramId !== selectedProgramId) return;
    try {
      localStorage.setItem(
        snapshotsKeyForProgram(selectedProgramId),
        JSON.stringify(snapshots)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedProgramId, hydratedProgramId, snapshots]);

  // Group curriculum courses & custom courses by termId
  const coursesByTerm = useMemo(() => {
    const map = new Map<TermId, CurriculumCourseItem[]>();
    for (const t of CHRONOLOGICAL_TERMS) map.set(t.id, []);
    if (curriculum) {
      for (const c of curriculum.courses) {
        const bucket = map.get(c.termId);
        if (bucket) bucket.push(c);
      }
    }
    return map;
  }, [curriculum]);

  const customCoursesByTerm = useMemo(() => {
    const map = new Map<TermId, CustomCourseEntry[]>();
    for (const t of CHRONOLOGICAL_TERMS) map.set(t.id, []);
    const extraBucket = map.get("extra")!;
    for (const c of customCourses) {
      // Route all custom/extra courses into the dedicated "extra" section
      extraBucket.push(c);
    }
    return map;
  }, [customCourses]);

  // Live AGNO/DNO calculation
  const summary = useMemo(
    () =>
      calculateGpaSummary(curriculum?.courses ?? [], entries, customCourses),
    [curriculum, entries, customCourses]
  );

  // Handlers
  const handleUpdateCourseEntry = useCallback(
    (courseId: number, patch: Partial<CourseGradeEntry>) => {
      setEntries((prev) => {
        const key = String(courseId);
        const current: CourseGradeEntry = prev[key] ?? { grade: null };
        const next: CourseGradeEntry = { ...current, ...patch };
        return { ...prev, [key]: next };
      });
    },
    []
  );

  const handleAddCustomCourse = useCallback((termId: TermId, termLabel: string) => {
    setCoursePickerTarget({ termId, termLabel });
  }, []);

  const handleReplaceCustomCourse = useCallback(
    (termId: TermId, termLabel: string, customId: string) => {
      setCoursePickerTarget({ termId, termLabel, replaceCustomId: customId });
    },
    []
  );

  const handleUpdateCustomCourse = useCallback(
    (customId: string, patch: Partial<CustomCourseEntry>) => {
      setCustomCourses((prev) =>
        prev.map((c) => (c.id === customId ? { ...c, ...patch } : c))
      );
    },
    []
  );

  const handleDeleteCustomCourse = useCallback((customId: string) => {
    setCustomCourses((prev) => prev.filter((c) => c.id !== customId));
  }, []);

  const handleClearTerm = useCallback(
    (termId: TermId) => {
      const termCurriculum = coursesByTerm.get(termId) ?? [];
      if (termCurriculum.length > 0) {
        setEntries((prev) => {
          const next = { ...prev };
          for (const c of termCurriculum) {
            const key = String(c.id);
            if (next[key]) {
              next[key] = { ...next[key], grade: null, simulatedGrade: null };
            }
          }
          return next;
        });
      }
      setCustomCourses((prev) =>
        prev.map((c) =>
          termId === "extra" || c.termId === termId
            ? { ...c, grade: null, simulatedGrade: null }
            : c
        )
      );
    },
    [coursesByTerm]
  );

  const handleClearSimulations = useCallback(() => {
    setEntries((prev) => {
      const next: Record<string, CourseGradeEntry> = {};
      for (const [k, v] of Object.entries(prev)) {
        next[k] = { ...v, simulatedGrade: null };
      }
      return next;
    });
    setCustomCourses((prev) =>
      prev.map((c) => ({ ...c, simulatedGrade: null }))
    );
  }, []);

  const handleApplySimulations = useCallback(() => {
    setEntries((prev) => {
      const next: Record<string, CourseGradeEntry> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v.simulatedGrade) {
          next[k] = { ...v, grade: v.simulatedGrade, simulatedGrade: null };
        } else {
          next[k] = v;
        }
      }
      return next;
    });
    setCustomCourses((prev) =>
      prev.map((c) =>
        c.simulatedGrade
          ? { ...c, grade: c.simulatedGrade, simulatedGrade: null }
          : c
      )
    );
  }, []);

  const handleSaveSnapshot = useCallback(
    (rawName?: string) => {
      if (!selectedProgramId) return;
      const trimmed = (rawName ?? "").trim();
      const defaultName = `Kayıt #${snapshots.length + 1} (${formatGpa(
        summary.gpa
      )})`;
      const newSnap: GpaSnapshot = {
        id: createId(),
        name: trimmed || defaultName,
        programId: selectedProgramId,
        gpa: summary.gpa,
        gradedCount: summary.gradedCount,
        entries: cloneData(entries),
        customCourses: cloneData(customCourses),
        createdAt: new Date().toISOString(),
      };
      setSnapshots((prev) => [newSnap, ...prev]);
      setActiveSnapshotId(newSnap.id);
    },
    [
      selectedProgramId,
      snapshots.length,
      summary.gpa,
      summary.gradedCount,
      entries,
      customCourses,
    ]
  );

  const handleLoadSnapshot = useCallback(
    (snapshotId: string) => {
      const target = snapshots.find((s) => s.id === snapshotId);
      if (!target) return;
      setEntries(cloneData(target.entries));
      setCustomCourses(cloneData(target.customCourses));
      setActiveSnapshotId(target.id);
    },
    [snapshots]
  );

  const handleOverwriteSnapshot = useCallback(
    (snapshotId: string) => {
      setSnapshots((prev) =>
        prev.map((s) =>
          s.id === snapshotId
            ? {
                ...s,
                gpa: summary.gpa,
                gradedCount: summary.gradedCount,
                entries: cloneData(entries),
                customCourses: cloneData(customCourses),
                createdAt: new Date().toISOString(),
              }
            : s
        )
      );
      setActiveSnapshotId(snapshotId);
    },
    [summary.gpa, summary.gradedCount, entries, customCourses]
  );

  const handleDeleteSnapshot = useCallback(
    (snapshotId: string) => {
      setSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
      setActiveSnapshotId((prev) => (prev === snapshotId ? null : prev));
    },
    []
  );

  const handleResetAll = useCallback(() => {
    if (
      summary.gradedCount === 0 &&
      !summary.hasSimulation &&
      customCourses.length === 0
    ) {
      return;
    }
    const ok = window.confirm(
      "Bu program için girdiğin tüm harf notları, simülasyonlar ve ek dersler temizlensin mi?"
    );
    if (!ok) return;
    setEntries({});
    setCustomCourses([]);
  }, [summary.gradedCount, summary.hasSimulation, customCourses.length]);

  const handleCacheElectives = useCallback(
    (groupCode: string, list: ElectiveCourseItem[]) => {
      setElectiveCache((prev) => ({ ...prev, [groupCode]: list }));
    },
    []
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--bg)]">
      {/* Compact Header (consistent with itu-prereq) */}
      <header className="flex shrink-0 flex-col gap-2 border-b border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 backdrop-blur-md sm:px-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="flex items-center">
            <Link
              href="/"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-blue-500/40 hover:text-[var(--text)]"
              title="Ana Panele Dön"
              aria-label="Ana Panele Dön"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>

          <h1 className="text-center text-sm font-semibold tracking-tight">
            İTÜ Not &amp; GNO Hesaplayıcı
          </h1>

          <div className="flex items-center justify-end gap-1.5">
            {/* Compact AGNO pill for quick visibility on mobile/small viewports */}
            <div className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 font-mono text-[11px] lg:hidden">
              <span className="text-[var(--text-muted)]">AGNO:</span>
              <span className="font-bold">{formatGpa(summary.gpa)}</span>
            </div>

            <button
              type="button"
              onClick={handleResetAll}
              title="Tüm notları ve ek dersleri sıfırla"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-red-500/40 hover:text-red-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 3-Step Program Selector */}
        {programs.length > 0 && (
          <div className="grid gap-1.5 sm:grid-cols-3">
            <select
              value={selectedFaculty}
              onChange={(e) => handleFacultyChange(e.target.value)}
              aria-label="Fakülte seç"
              className="h-8 w-full truncate rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs outline-none focus:border-blue-500"
            >
              {faculties.map((fac) => (
                <option key={fac} value={fac}>
                  {fac}
                </option>
              ))}
            </select>

            <select
              value={selectedProgramKey}
              onChange={(e) => handleProgramKeyChange(e.target.value)}
              aria-label="Bölüm / Program seç"
              className="h-8 w-full truncate rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs outline-none focus:border-blue-500"
            >
              {programsInFaculty.map((prog) => (
                <option key={prog.key} value={prog.key}>
                  {prog.name}
                </option>
              ))}
            </select>

            <select
              value={selectedProgramId ?? ""}
              onChange={(e) => setSelectedProgramId(Number(e.target.value))}
              aria-label="Müfredat yılı seç"
              className="h-8 w-full truncate rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs outline-none focus:border-blue-500"
            >
              {plansForProgram.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {formatPlanLabel(plan.planPeriod)} ({plan.language})
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {/* Main Scrollable Body */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6">
          {programs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
              <AlertCircle className="mb-3 h-8 w-8 text-amber-500" />
              <h2 className="text-base font-semibold">
                Veritabanında kayıtlı İTÜ müfredatı bulunamadı
              </h2>
              <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
                Müfredatları çekmek için terminalde{" "}
                <code className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono">
                  npm run sync:all
                </code>{" "}
                komutunu çalıştırabilirsin.
              </p>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-sm text-[var(--text-muted)]">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              <span>Müfredat dersleri yükleniyor...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/5 px-6 py-12 text-center">
              <AlertCircle className="mb-2 h-6 w-6 text-red-500" />
              <div className="text-sm font-medium text-red-600 dark:text-red-400">
                {error}
              </div>
            </div>
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
              {/* Left: Normal Semesters (1-8) + Extra Courses Section */}
              <div className="space-y-4">
                {CHRONOLOGICAL_TERMS.map((term) => {
                  const termCourses = coursesByTerm.get(term.id) ?? [];
                  const termCustom = customCoursesByTerm.get(term.id) ?? [];
                  // Hide normal semesters only if a program has fewer than 8 semesters (e.g. ön-lisans 4 semesters)
                  if (!term.isExtra && termCourses.length === 0) {
                    return null;
                  }

                  return (
                    <SemesterSection
                      key={term.id}
                      term={term}
                      curriculumCourses={termCourses}
                      customCourses={termCustom}
                      entries={entries}
                      summary={summary.terms[term.id]}
                      onUpdateCourseEntry={handleUpdateCourseEntry}
                      onAddCustomCourse={
                        term.isExtra
                          ? () => handleAddCustomCourse(term.id, term.label)
                          : undefined
                      }
                      onUpdateCustomCourse={handleUpdateCustomCourse}
                      onReplaceCustomCourse={(customId) =>
                        handleReplaceCustomCourse(term.id, term.label, customId)
                      }
                      onDeleteCustomCourse={handleDeleteCustomCourse}
                      onClearTerm={() => handleClearTerm(term.id)}
                      onOpenElectivePicker={(course) =>
                        setElectivePickerTarget(course)
                      }
                    />
                  );
                })}
              </div>

              {/* Right: Sticky Summary & Simulator Sidebar */}
              <div className="lg:sticky lg:top-4">
                <SummarySidebar
                  summary={summary}
                  snapshots={snapshots}
                  activeSnapshotId={activeSnapshotId}
                  onSaveSnapshot={handleSaveSnapshot}
                  onLoadSnapshot={handleLoadSnapshot}
                  onOverwriteSnapshot={handleOverwriteSnapshot}
                  onDeleteSnapshot={handleDeleteSnapshot}
                  onClearSimulations={handleClearSimulations}
                  onApplySimulations={handleApplySimulations}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Real ITU Course Picker Modal */}
      {coursePickerTarget && (
        <CoursePickerModal
          open={true}
          termLabel={coursePickerTarget.termLabel}
          onSelect={(picked) => {
            const resolvedCredits = picked.credits ?? 3;
            if (coursePickerTarget.replaceCustomId) {
              handleUpdateCustomCourse(coursePickerTarget.replaceCustomId, {
                code: picked.code,
                title: picked.title,
                credits: resolvedCredits,
              });
            } else {
              setCustomCourses((prev) => [
                ...prev,
                {
                  id: createId(),
                  termId: coursePickerTarget.termId,
                  code: picked.code,
                  title: picked.title,
                  credits: resolvedCredits,
                  grade: null,
                  simulatedGrade: null,
                },
              ]);
            }
          }}
          onClose={() => setCoursePickerTarget(null)}
        />
      )}

      {/* Elective Pool Picker Modal */}
      {electivePickerTarget &&
        selectedProgramId &&
        electivePickerTarget.electiveGroupCode && (
          <ElectivePickerModal
            open={true}
            programId={selectedProgramId}
            groupCode={electivePickerTarget.electiveGroupCode}
            groupName={
              electivePickerTarget.electiveGroupName ||
              electivePickerTarget.courseTitle
            }
            cachedCourses={electiveCache[electivePickerTarget.electiveGroupCode]}
            onCacheLoaded={handleCacheElectives}
            onSelect={(picked) => {
              handleUpdateCourseEntry(electivePickerTarget.id, {
                selectedElectiveCode: picked.courseCode,
                selectedElectiveTitle: picked.courseTitle,
                creditOverride:
                  picked.credits !== null
                    ? picked.credits
                    : electivePickerTarget.credits,
              });
            }}
            onClose={() => setElectivePickerTarget(null)}
          />
        )}

      {/* Floating bottom-right AGNO & Credit mini badge */}
      {curriculum && (
        <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)]/85 px-3 py-2 font-mono text-xs shadow-lg backdrop-blur-md transition-all hover:border-blue-500/40 hover:bg-[var(--surface)]">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-sans text-[var(--text-muted)]">
              AGNO
            </span>
            <span className="font-bold text-[var(--text)]">
              {formatGpa(summary.gpa)}
            </span>
            {summary.hasSimulation && summary.simulatedGpa !== null && (
              <>
                <span className="text-violet-500">→</span>
                <span className="font-bold text-violet-600 dark:text-violet-400">
                  {formatGpa(summary.simulatedGpa)}
                </span>
              </>
            )}
          </div>
          <span className="h-3.5 w-px bg-[var(--border)]" />
          <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text)]">
              {formatCredits(summary.completedCredits)}
            </span>
            <span>Kr</span>
          </div>
        </div>
      )}
    </div>
  );
}
