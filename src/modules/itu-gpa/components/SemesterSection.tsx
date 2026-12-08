"use client";

import React, { useState } from "react";
import {
  BookPlus,
  ChevronDown,
  ChevronRight,
  Eraser,
  Plus,
} from "lucide-react";
import { cn } from "@/core/lib/utils";
import { formatCredits, formatGpa } from "../engine/gpaCalculator";
import type {
  CourseGradeEntry,
  CurriculumCourseItem,
  CustomCourseEntry,
  TermDefinition,
  TermGpaSummary,
} from "../types";
import { CurriculumCourseRow, CustomCourseRow } from "./CourseGradeRow";

interface SemesterSectionProps {
  term: TermDefinition;
  curriculumCourses: CurriculumCourseItem[];
  customCourses: CustomCourseEntry[];
  entries: Record<string, CourseGradeEntry>;
  summary: TermGpaSummary;
  onUpdateCourseEntry: (
    courseId: number,
    patch: Partial<CourseGradeEntry>
  ) => void;
  onAddCustomCourse?: () => void;
  onUpdateCustomCourse: (
    customId: string,
    patch: Partial<CustomCourseEntry>
  ) => void;
  onReplaceCustomCourse: (customId: string) => void;
  onDeleteCustomCourse: (customId: string) => void;
  onClearTerm: () => void;
  onOpenElectivePicker: (course: CurriculumCourseItem) => void;
}

export function SemesterSection({
  term,
  curriculumCourses,
  customCourses,
  entries,
  summary,
  onUpdateCourseEntry,
  onAddCustomCourse,
  onUpdateCustomCourse,
  onReplaceCustomCourse,
  onDeleteCustomCourse,
  onClearTerm,
  onOpenElectivePicker,
}: SemesterSectionProps) {
  const [collapsed, setCollapsed] = useState(false);

  const hasAnyGradesOrSim =
    summary.gradedCourseCount > 0 || summary.simulatedCourseCount > 0;
  const hasSim = summary.simulatedCourseCount > 0;
  const totalCount = curriculumCourses.length + customCourses.length;

  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border bg-[var(--surface)] shadow-2xs",
        term.isExtra
          ? "border-indigo-500/30"
          : "border-[var(--border)]"
      )}
    >
      {/* Term Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-2 text-left"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          )}
          {term.isExtra && (
            <BookPlus className="h-3.5 w-3.5 text-indigo-500" />
          )}
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold tracking-tight sm:text-sm">
                {term.label}
              </h2>
              <span className="rounded-md bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                {totalCount} ders
              </span>
            </div>
            {term.isExtra && (
              <p className="text-[11px] text-[var(--text-muted)]">
                Zorunlu program dışında alınan dersler (ek İTB, SNT, kendi seçmelilerin vb.)
              </p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-2">
          {/* Credits pill */}
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            {formatCredits(summary.gpaCredits)}
            {summary.totalCurriculumCredits > 0
              ? ` / ${formatCredits(summary.totalCurriculumCredits)}`
              : ""}{" "}
            Kr
          </span>

          {/* DNO badge */}
          <div className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px]">
            <span className="text-[var(--text-muted)]">
              {term.isExtra ? "Ort:" : "DNO:"}
            </span>
            <span className="font-semibold text-[var(--text)]">
              {formatGpa(summary.gpa)}
            </span>
            {hasSim && summary.simulatedGpa !== null && (
              <>
                <span className="text-violet-500">→</span>
                <span className="font-semibold text-violet-600 dark:text-violet-400">
                  {formatGpa(summary.simulatedGpa)}
                </span>
              </>
            )}
          </div>

          {hasAnyGradesOrSim && (
            <button
              type="button"
              onClick={onClearTerm}
              title="Bu bölümdeki notları temizle"
              className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg)] hover:text-red-500"
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Course Rows */}
      {!collapsed && (
        <div>
          {totalCount === 0 && term.isExtra ? (
            <div className="px-4 py-5 text-center text-xs text-[var(--text-muted)]">
              Programın dışında aldığın ek dersleri (İTB, SNT, kendi seçmelilerin vb.) aşağıdan ekleyebilirsin.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {curriculumCourses.map((course) => (
                <CurriculumCourseRow
                  key={course.id}
                  course={course}
                  entry={entries[String(course.id)]}
                  onUpdateEntry={(patch) =>
                    onUpdateCourseEntry(course.id, patch)
                  }
                  onOpenElectivePicker={
                    course.isElective && course.electiveGroupCode
                      ? () => onOpenElectivePicker(course)
                      : undefined
                  }
                />
              ))}

              {customCourses.map((custom) => (
                <CustomCourseRow
                  key={custom.id}
                  course={custom}
                  onUpdate={(patch) => onUpdateCustomCourse(custom.id, patch)}
                  onReplaceCourse={() => onReplaceCustomCourse(custom.id)}
                  onDelete={() => onDeleteCustomCourse(custom.id)}
                />
              ))}
            </div>
          )}

          {/* Add Extra Course Footer (only in Extra section) */}
          {term.isExtra && onAddCustomCourse && (
            <div className="border-t border-[var(--border)] bg-[var(--surface-muted)]/30 px-3 py-2">
              <button
                type="button"
                onClick={onAddCustomCourse}
                className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-500/20 dark:text-indigo-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Ek Ders Ekle (İTB, SNT, Seçmeli vb.)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
