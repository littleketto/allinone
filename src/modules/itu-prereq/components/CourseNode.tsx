"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Check, Lock, LockOpen } from "lucide-react";
import { cn } from "@/core/lib/utils";
import type { DiagramCourseNodeData } from "../types";

export interface CourseNodeRuntimeData extends DiagramCourseNodeData {
  highlightState?: "selected" | "ancestor" | "descendant" | "dimmed" | "normal";
  cardWidth?: number;
  isCompleted?: boolean;
  isEligible?: boolean;
  hasPrereqs?: boolean;
  onToggleComplete?: (id: string) => void;
}

interface BranchPalette {
  badge: string;
  accentBar: string;
}

const PALETTES: BranchPalette[] = [
  {
    badge: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/35",
    accentBar: "bg-blue-500",
  },
  {
    badge: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35",
    accentBar: "bg-violet-500",
  },
  {
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
    accentBar: "bg-emerald-500",
  },
  {
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
    accentBar: "bg-amber-500",
  },
  {
    badge: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
    accentBar: "bg-rose-500",
  },
  {
    badge: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/35",
    accentBar: "bg-cyan-500",
  },
  {
    badge: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/35",
    accentBar: "bg-fuchsia-500",
  },
  {
    badge: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35",
    accentBar: "bg-teal-500",
  },
  {
    badge: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35",
    accentBar: "bg-orange-500",
  },
  {
    badge: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
    accentBar: "bg-indigo-500",
  },
  {
    badge: "bg-lime-500/15 text-lime-700 dark:text-lime-300 border-lime-500/35",
    accentBar: "bg-lime-500",
  },
  {
    badge: "bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/35",
    accentBar: "bg-pink-500",
  },
  {
    badge: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
    accentBar: "bg-sky-500",
  },
  {
    badge: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35",
    accentBar: "bg-purple-500",
  },
  {
    badge: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/35",
    accentBar: "bg-red-500",
  },
  {
    badge: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/35",
    accentBar: "bg-yellow-500",
  },
];

// Curated distinct colors for common ITU prefixes so core branches never collide
const PINNED_BRANCH_INDEX: Record<string, number> = {
  CEN: 0, // blue
  BLG: 0, // blue
  YZV: 9, // indigo
  SIB: 5, // cyan
  MAT: 1, // violet
  FIZ: 2, // emerald
  KIM: 7, // teal
  BIO: 10, // lime
  EEE: 3, // amber
  EHB: 8, // orange
  ELK: 15, // yellow
  KON: 13, // purple
  DAN: 12, // sky
  ING: 4, // rose
  TUR: 11, // pink
  ATA: 14, // red
  MAK: 6, // fuchsia
};

function getBranchPalette(branch: string): BranchPalette {
  const key = branch.trim().toUpperCase();
  if (key in PINNED_BRANCH_INDEX) {
    return PALETTES[PINNED_BRANCH_INDEX[key]];
  }
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return PALETTES[hash % PALETTES.length];
}

function CourseNodeComponent({ data }: NodeProps) {
  const d = data as unknown as CourseNodeRuntimeData;
  const state = d.highlightState ?? "normal";
  const width = d.cardWidth ?? 176;
  const isCompact = width < 130;
  const palette = getBranchPalette(d.branchCode);
  const completed = Boolean(d.isCompleted);
  const eligible = d.isEligible ?? true;
  const showLockStatus = !completed && Boolean(d.hasPrereqs);

  return (
    <div
      style={{ width }}
      className={cn(
        "group relative h-[104px] cursor-pointer overflow-hidden rounded-xl border bg-[var(--surface)] text-left shadow-xs transition-all duration-200",
        isCompact ? "px-2 py-2 pl-2.5" : "px-3 py-2.5 pl-3.5",
        state === "normal" &&
          !completed &&
          "border-[var(--border)] hover:border-blue-500/60 hover:shadow-md",
        state === "normal" &&
          completed &&
          "border-[var(--border)]/60 bg-[var(--surface)]/40 opacity-35 grayscale hover:opacity-75",
        state === "selected" &&
          "border-blue-600 ring-2 ring-blue-500/40 shadow-lg dark:border-blue-400",
        state === "ancestor" &&
          "border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/30 shadow-md dark:bg-amber-950/30",
        state === "descendant" &&
          "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30 shadow-md dark:bg-emerald-950/30",
        state === "dimmed" && "border-[var(--border)] opacity-25"
      )}
    >
      {/* Left branch-color accent strip */}
      <span
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 w-1",
          completed ? "bg-slate-400/50 dark:bg-slate-600/50" : palette.accentBar
        )}
      />

      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-0 !bg-slate-400 dark:!bg-slate-500"
      />

      <div className="mb-1.5 flex items-center justify-between gap-1">
        <span
          className={cn(
            "inline-flex items-center truncate rounded-md border font-bold tracking-wide",
            isCompact ? "px-1 py-0.5 text-[10px]" : "px-1.5 py-0.5 text-[11px]",
            completed
              ? "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]"
              : palette.badge
          )}
        >
          {d.code}
        </span>

        <div className="flex shrink-0 items-center gap-1">
          {showLockStatus &&
            (eligible ? (
              <span
                title="Ön şartları tamamlandı — Alınabilir"
                className="text-emerald-500"
              >
                <LockOpen className="h-3 w-3" />
              </span>
            ) : (
              <span
                title="Ön şartı henüz tamamlanmadı (Kilitli)"
                className="text-amber-500/85"
              >
                <Lock className="h-3 w-3" />
              </span>
            ))}
          {!isCompact && d.credits !== null && (
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {d.credits} Kr
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              d.onToggleComplete?.(d.code);
            }}
            title={completed ? "Tamamlandı işaretini kaldır" : "Dersi verdim olarak işaretle"}
            aria-label={completed ? `${d.code} tamamlandı` : `${d.code} tamamlandı işaretle`}
            className={cn(
              "flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-colors",
              completed
                ? "border-slate-400/60 bg-slate-500/20 text-[var(--text-muted)] dark:border-slate-500/60"
                : "border-[var(--border)] bg-[var(--bg)]/80 text-transparent hover:border-slate-400 hover:text-[var(--text-muted)]/60"
            )}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </button>
        </div>
      </div>

      <div
        className={cn(
          "font-medium leading-snug text-[var(--text)]",
          isCompact ? "line-clamp-3 text-[11px]" : "line-clamp-2 min-h-[36px] text-xs"
        )}
        title={d.title}
      >
        {d.title}
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-0 !bg-slate-400 dark:!bg-slate-500"
      />
    </div>
  );
}

export const CourseNode = memo(CourseNodeComponent);
