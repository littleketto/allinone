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

const BADGE_TONES = [
  "bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/25",
  "bg-violet-500/10 text-violet-600 dark:text-violet-300 border-violet-500/25",
  "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/25",
  "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/25",
  "bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/25",
  "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border-cyan-500/25",
  "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300 border-fuchsia-500/25",
  "bg-teal-500/10 text-teal-600 dark:text-teal-300 border-teal-500/25",
  "bg-orange-500/10 text-orange-600 dark:text-orange-300 border-orange-500/25",
  "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-500/25",
  "bg-sky-500/10 text-sky-600 dark:text-sky-300 border-sky-500/25",
  "bg-pink-500/10 text-pink-600 dark:text-pink-300 border-pink-500/25",
];

const PINNED_BRANCH_INDEX: Record<string, number> = {
  CEN: 0,
  BLG: 0,
  YZV: 9,
  SIB: 5,
  MAT: 1,
  FIZ: 2,
  KIM: 7,
  EEE: 3,
  EHB: 8,
  DAN: 10,
  ING: 4,
  TUR: 11,
  ATA: 4,
  MAK: 6,
};

function getBadgeTone(branch: string): string {
  const key = branch.trim().toUpperCase();
  if (key in PINNED_BRANCH_INDEX) {
    return BADGE_TONES[PINNED_BRANCH_INDEX[key]];
  }
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return BADGE_TONES[hash % BADGE_TONES.length];
}

function CourseNodeComponent({ data }: NodeProps) {
  const d = data as unknown as CourseNodeRuntimeData;
  const state = d.highlightState ?? "normal";
  const width = d.cardWidth ?? 176;
  const isCompact = width < 130;

  const completed = Boolean(d.isCompleted);
  const hasPrereqs = Boolean(d.hasPrereqs);
  const unlocked = !completed && hasPrereqs && (d.isEligible ?? true);
  const locked = !completed && hasPrereqs && !(d.isEligible ?? true);

  return (
    <div
      style={{ width }}
      className={cn(
        "group relative flex h-[94px] cursor-pointer flex-col justify-between rounded-lg border bg-[#ffffff] text-left transition-all duration-150 dark:bg-[#13161C]",
        "dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]",
        isCompact ? "px-2 py-1.5" : "px-2.5 py-2",
        // Base status styling
        state === "normal" &&
          !completed &&
          !unlocked &&
          "border-slate-200 hover:border-slate-300 dark:border-white/[0.08] dark:hover:border-white/20",
        state === "normal" &&
          unlocked &&
          "border-blue-500/40 bg-blue-500/[0.05] hover:border-blue-500/60 dark:bg-blue-500/[0.05]",
        state === "normal" &&
          completed &&
          "border-emerald-500/25 bg-emerald-500/[0.05] opacity-60 hover:opacity-85 dark:bg-emerald-500/[0.05]",
        // Chain highlight overrides
        state === "selected" &&
          "border-blue-500 ring-1 ring-blue-500/50 shadow-lg",
        state === "ancestor" &&
          "border-amber-500/70 bg-amber-500/[0.07] ring-1 ring-amber-500/30",
        state === "descendant" &&
          "border-emerald-500/70 bg-emerald-500/[0.07] ring-1 ring-emerald-500/30",
        state === "dimmed" &&
          "border-slate-200 opacity-25 dark:border-white/[0.06]"
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-1.5 !w-1.5 !border-0 !bg-zinc-500/70"
      />

      {/* Top row: Monospace code + lock/check */}
      <div className="flex items-center justify-between gap-1">
        <span
          className={cn(
            "inline-flex items-center truncate rounded border font-mono font-semibold tracking-tight",
            isCompact ? "px-1 py-0.5 text-[10px]" : "px-1.5 py-0.5 text-[11px]",
            getBadgeTone(d.branchCode)
          )}
        >
          {d.code}
        </span>

        <div className="flex shrink-0 items-center gap-1">
          {unlocked && (
            <span
              title="Ön şartları tamamlandı — Alınabilir"
              className="text-emerald-400"
            >
              <LockOpen className="h-3 w-3" />
            </span>
          )}
          {locked && (
            <span
              title="Ön şartı henüz tamamlanmadı (Kilitli)"
              className="text-amber-500/85"
            >
              <Lock className="h-3 w-3" />
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              d.onToggleComplete?.(d.code);
            }}
            title={
              completed
                ? "Tamamlandı işaretini kaldır"
                : "Dersi verdim olarak işaretle"
            }
            aria-label={
              completed ? `${d.code} tamamlandı` : `${d.code} tamamlandı işaretle`
            }
            className={cn(
              "flex h-4 w-4 items-center justify-center rounded border transition-colors",
              completed
                ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-400"
                : "border-slate-300 bg-transparent text-transparent hover:border-emerald-500/50 hover:text-emerald-400/60 dark:border-white/15"
            )}
          >
            <Check className="h-2.5 w-2.5 stroke-[2.75]" />
          </button>
        </div>
      </div>

      {/* Middle: Course Title */}
      <div
        className={cn(
          "font-medium leading-snug text-slate-800 dark:text-zinc-100",
          isCompact ? "line-clamp-2 text-[10.5px]" : "line-clamp-2 text-[11.5px]"
        )}
        title={d.title}
      >
        {d.title}
      </div>

      {/* Footer: Monospace Credit */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-zinc-500">
        <span>{d.credits !== null ? `${d.credits} Kr` : "—"}</span>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-1.5 !w-1.5 !border-0 !bg-zinc-500/70"
      />
    </div>
  );
}

export const CourseNode = memo(CourseNodeComponent);
