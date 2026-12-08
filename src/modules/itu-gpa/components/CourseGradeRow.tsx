"use client";

import React, { useState } from "react";
import { ArrowRight, BookMarked, RotateCcw, Trash2, X } from "lucide-react";
import { cn } from "@/core/lib/utils";
import {
  formatCredits,
  ITU_GRADE_LIST,
  ITU_GRADE_MAP,
} from "../engine/gpaCalculator";
import type {
  CourseGradeEntry,
  CurriculumCourseItem,
  CustomCourseEntry,
  LetterGrade,
} from "../types";

function getGradeAccentClass(
  grade: LetterGrade | null,
  hasSimulation: boolean
): string {
  if (hasSimulation) {
    return "border-l-violet-500 bg-violet-500/[0.04]";
  }
  if (!grade) return "border-l-transparent";
  const meta = ITU_GRADE_MAP[grade];
  if (!meta) return "border-l-transparent";
  if (meta.category === "failed") return "border-l-red-500 bg-red-500/[0.03]";
  if (meta.category === "passed") return "border-l-emerald-500/80";
  return "border-l-slate-400";
}

function getGradeSelectStyle(grade: LetterGrade | null): string {
  if (!grade) {
    return "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]";
  }
  const meta = ITU_GRADE_MAP[grade];
  if (!meta) {
    return "border-[var(--border)] bg-[var(--bg)] text-[var(--text)]";
  }
  if (meta.category === "failed") {
    return "border-red-500/40 bg-red-500/10 font-semibold text-red-600 dark:text-red-400";
  }
  if (meta.category === "passed") {
    return "border-emerald-500/40 bg-emerald-500/10 font-semibold text-emerald-700 dark:text-emerald-400";
  }
  return "border-slate-400/40 bg-slate-500/10 font-medium text-[var(--text)]";
}

interface CurriculumCourseRowProps {
  course: CurriculumCourseItem;
  entry?: CourseGradeEntry;
  onUpdateEntry: (patch: Partial<CourseGradeEntry>) => void;
  onOpenElectivePicker?: () => void;
}

export function CurriculumCourseRow({
  course,
  entry,
  onUpdateEntry,
  onOpenElectivePicker,
}: CurriculumCourseRowProps) {
  const grade = entry?.grade ?? null;
  const simulatedGrade = entry?.simulatedGrade ?? null;
  const [simOpen, setSimOpen] = useState(simulatedGrade !== null);
  const [editingCredit, setEditingCredit] = useState(false);

  const effectiveCredits =
    entry?.creditOverride !== undefined && entry?.creditOverride !== null
      ? entry.creditOverride
      : course.credits ?? 0;

  const isCreditOverridden =
    entry?.creditOverride !== undefined &&
    entry?.creditOverride !== null &&
    entry.creditOverride !== (course.credits ?? 0);

  const isZeroCredit = effectiveCredits === 0;
  const isSimVisible = simOpen || simulatedGrade !== null;

  const displayCode = course.isElective
    ? entry?.selectedElectiveCode || course.electiveGroupCode || "SEÇMELİ"
    : course.courseCode || "—";

  const displayTitle = course.isElective
    ? entry?.selectedElectiveTitle ||
      course.electiveGroupName ||
      course.courseTitle
    : course.courseTitle;

  const handleToggleSim = () => {
    if (isSimVisible) {
      setSimOpen(false);
      if (simulatedGrade !== null) {
        onUpdateEntry({ simulatedGrade: null });
      }
    } else {
      setSimOpen(true);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-2 border-l-2 px-3 py-2 transition-colors sm:flex-row sm:items-center sm:justify-between",
        getGradeAccentClass(grade, simulatedGrade !== null)
      )}
    >
      {/* Left: Code + Title + Elective button */}
      <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
        <span
          className={cn(
            "mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold sm:mt-0",
            course.isElective
              ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
              : "bg-[var(--surface-muted)] text-[var(--text)]"
          )}
        >
          {displayCode}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-xs font-medium text-[var(--text)]">
              {displayTitle}
            </span>
            {isZeroCredit && (
              <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                AGNO&apos;ya katılmaz
              </span>
            )}
          </div>

          {course.isElective && onOpenElectivePicker && (
            <div className="mt-0.5 flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenElectivePicker}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                <BookMarked className="h-3 w-3" />
                {entry?.selectedElectiveCode ? "Seçmeliyi Değiştir" : "Havuzdan Seç"}
              </button>
              {entry?.selectedElectiveCode && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEntry({
                      selectedElectiveCode: null,
                      selectedElectiveTitle: null,
                      creditOverride: null,
                    })
                  }
                  className="text-[11px] text-[var(--text-muted)] hover:text-red-500"
                >
                  Temizle
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Credits + Grade + Retake Simulator */}
      <div className="flex flex-wrap items-center justify-end gap-1.5 sm:shrink-0">
        {/* Editable Credit Pill */}
        {editingCredit ? (
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={0}
              max={20}
              step={0.5}
              value={effectiveCredits}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val >= 0 && val <= 20) {
                  onUpdateEntry({ creditOverride: val });
                }
              }}
              onBlur={() => setEditingCredit(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") {
                  setEditingCredit(false);
                }
              }}
              className="w-14 rounded-md border border-blue-500 bg-[var(--bg)] px-1.5 py-1 text-center font-mono text-xs outline-none"
              autoFocus
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditingCredit(true)}
            title="Krediyi düzenlemek için tıkla"
            className={cn(
              "rounded-md border px-2 py-1 font-mono text-[11px] transition-colors",
              isCreditOverridden
                ? "border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-blue-500/40 hover:text-[var(--text)]"
            )}
          >
            {formatCredits(effectiveCredits)} Kr
          </button>
        )}

        {/* Primary Grade Selector */}
        <select
          value={grade ?? ""}
          onChange={(e) =>
            onUpdateEntry({
              grade: (e.target.value || null) as LetterGrade | null,
            })
          }
          aria-label={`${displayCode} harf notu`}
          className={cn(
            "h-7 rounded-md border px-2 font-mono text-xs outline-none transition-colors focus:border-blue-500",
            getGradeSelectStyle(grade)
          )}
        >
          <option value="">Not —</option>
          {ITU_GRADE_LIST.map((g) => (
            <option key={g.grade} value={g.grade}>
              {g.grade}
              {g.points !== null ? ` (${g.points.toFixed(2)})` : ""}
            </option>
          ))}
        </select>

        {/* Retake / Upgrade Simulator */}
        {isSimVisible ? (
          <div className="flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/10 px-1.5 py-0.5">
            <ArrowRight className="h-3 w-3 text-violet-500" />
            <select
              value={simulatedGrade ?? ""}
              onChange={(e) =>
                onUpdateEntry({
                  simulatedGrade: (e.target.value || null) as LetterGrade | null,
                })
              }
              aria-label={`${displayCode} tekrar/simülasyon notu`}
              className="h-6 bg-transparent font-mono text-xs font-semibold text-violet-700 outline-none dark:text-violet-300"
            >
              <option value="">Simüle —</option>
              {ITU_GRADE_LIST.map((g) => (
                <option key={g.grade} value={g.grade}>
                  {g.grade}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleToggleSim}
              title="Bu dersin simülasyonunu kapat"
              className="rounded p-0.5 text-violet-500 hover:bg-violet-500/20"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleToggleSim}
            title="Tekrar / Yükseltme Simülasyonu"
            aria-label="Tekrar veya yükseltme simüle et"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-violet-500/50 hover:text-violet-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          disabled={!grade}
          onClick={() => onUpdateEntry({ grade: null })}
          title={grade ? "Girilen notu sil" : "Silinecek not yok"}
          aria-label={`${displayCode} notunu sil`}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] transition-colors",
            grade
              ? "text-[var(--text-muted)] hover:border-red-500/50 hover:text-red-500"
              : "cursor-not-allowed text-[var(--text-muted)] opacity-35"
          )}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

interface CustomCourseRowProps {
  course: CustomCourseEntry;
  onUpdate: (patch: Partial<CustomCourseEntry>) => void;
  onReplaceCourse: () => void;
  onDelete: () => void;
}

export function CustomCourseRow({
  course,
  onUpdate,
  onReplaceCourse,
  onDelete,
}: CustomCourseRowProps) {
  const [simOpen, setSimOpen] = useState(
    course.simulatedGrade !== undefined && course.simulatedGrade !== null
  );
  const [editingCredit, setEditingCredit] = useState(false);
  const isSimVisible = simOpen || (course.simulatedGrade ?? null) !== null;
  const isZeroCredit = course.credits === 0;

  const handleToggleSim = () => {
    if (isSimVisible) {
      setSimOpen(false);
      if (course.simulatedGrade) {
        onUpdate({ simulatedGrade: null });
      }
    } else {
      setSimOpen(true);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-2 border-l-2 px-3 py-2 transition-colors sm:flex-row sm:items-center sm:justify-between",
        getGradeAccentClass(course.grade, (course.simulatedGrade ?? null) !== null)
      )}
    >
      {/* Left: Real Course Code + Title + Change button */}
      <div className="flex min-w-0 flex-1 items-start gap-2 sm:items-center">
        <span className="mt-0.5 shrink-0 rounded bg-blue-600/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400 sm:mt-0">
          Ek
        </span>
        <span className="mt-0.5 shrink-0 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--text)] sm:mt-0">
          {course.code || "—"}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-xs font-medium text-[var(--text)]">
              {course.title || "Ders seçilmedi"}
            </span>
            {isZeroCredit && (
              <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                AGNO&apos;ya katılmaz
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onReplaceCourse}
            className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            <BookMarked className="h-3 w-3" />
            <span>Dersi Değiştir</span>
          </button>
        </div>
      </div>

      {/* Right: Credits + Grade + Sim + Delete */}
      <div className="flex flex-wrap items-center justify-end gap-1.5 sm:shrink-0">
        {editingCredit ? (
          <input
            type="number"
            min={0}
            max={20}
            step={0.5}
            value={course.credits}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isFinite(val) && val >= 0 && val <= 20) {
                onUpdate({ credits: val });
              }
            }}
            onBlur={() => setEditingCredit(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") {
                setEditingCredit(false);
              }
            }}
            aria-label="Ek ders kredisi"
            className="w-14 rounded-md border border-blue-500 bg-[var(--bg)] px-1.5 py-1 text-center font-mono text-xs outline-none"
            autoFocus
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingCredit(true)}
            title="Krediyi düzenlemek için tıkla"
            className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 font-mono text-[11px] text-[var(--text-muted)] transition-colors hover:border-blue-500/40 hover:text-[var(--text)]"
          >
            {formatCredits(course.credits)} Kr
          </button>
        )}

        <select
          value={course.grade ?? ""}
          onChange={(e) =>
            onUpdate({
              grade: (e.target.value || null) as LetterGrade | null,
            })
          }
          aria-label="Ek ders harf notu"
          className={cn(
            "h-7 rounded-md border px-2 font-mono text-xs outline-none transition-colors focus:border-blue-500",
            getGradeSelectStyle(course.grade)
          )}
        >
          <option value="">Not —</option>
          {ITU_GRADE_LIST.map((g) => (
            <option key={g.grade} value={g.grade}>
              {g.grade}
              {g.points !== null ? ` (${g.points.toFixed(2)})` : ""}
            </option>
          ))}
        </select>

        {isSimVisible ? (
          <div className="flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/10 px-1.5 py-0.5">
            <ArrowRight className="h-3 w-3 text-violet-500" />
            <select
              value={course.simulatedGrade ?? ""}
              onChange={(e) =>
                onUpdate({
                  simulatedGrade: (e.target.value || null) as LetterGrade | null,
                })
              }
              aria-label="Ek ders tekrar/simülasyon notu"
              className="h-6 bg-transparent font-mono text-xs font-semibold text-violet-700 outline-none dark:text-violet-300"
            >
              <option value="">Simüle —</option>
              {ITU_GRADE_LIST.map((g) => (
                <option key={g.grade} value={g.grade}>
                  {g.grade}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleToggleSim}
              title="Simülasyonu kapat"
              className="rounded p-0.5 text-violet-500 hover:bg-violet-500/20"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleToggleSim}
            title="Tekrar / Yükseltme Simülasyonu"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-violet-500/50 hover:text-violet-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          disabled={!course.grade}
          onClick={() => onUpdate({ grade: null })}
          title={course.grade ? "Girilen notu sil" : "Silinecek not yok"}
          aria-label="Ek ders notunu sil"
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] transition-colors",
            course.grade
              ? "text-[var(--text-muted)] hover:border-red-500/50 hover:text-red-500"
              : "cursor-not-allowed text-[var(--text-muted)] opacity-35"
          )}
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onDelete}
          title="Ek dersi sil"
          aria-label="Ek dersi sil"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-red-500/50 hover:text-red-500"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
