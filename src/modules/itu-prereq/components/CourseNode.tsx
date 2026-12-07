"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { cn } from "@/core/lib/utils";
import type { DiagramCourseNodeData } from "../types";

export interface CourseNodeRuntimeData extends DiagramCourseNodeData {
  highlightState?: "selected" | "ancestor" | "descendant" | "dimmed" | "normal";
  cardWidth?: number;
}

function branchBadgeColor(branch: string): string {
  switch (branch) {
    case "CEN":
    case "BLG":
      return "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30";
    case "MAT":
      return "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30";
    case "FIZ":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    case "ING":
    case "TUR":
    case "ATA":
      return "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30";
    default:
      return "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30";
  }
}

function CourseNodeComponent({ data }: NodeProps) {
  const d = data as unknown as CourseNodeRuntimeData;
  const state = d.highlightState ?? "normal";
  const width = d.cardWidth ?? 176;
  const isCompact = width < 130;

  return (
    <div
      style={{ width }}
      className={cn(
        "group relative h-[104px] cursor-pointer rounded-xl border bg-[var(--surface)] text-left shadow-xs transition-all duration-150",
        isCompact ? "px-2 py-2" : "px-3 py-2.5",
        state === "normal" &&
          "border-[var(--border)] hover:border-blue-500/60 hover:shadow-md",
        state === "selected" &&
          "border-blue-600 ring-2 ring-blue-500/40 shadow-lg dark:border-blue-400",
        state === "ancestor" &&
          "border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/30 shadow-md dark:bg-amber-950/30",
        state === "descendant" &&
          "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30 shadow-md dark:bg-emerald-950/30",
        state === "dimmed" && "border-[var(--border)] opacity-25"
      )}
    >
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
            branchBadgeColor(d.branchCode)
          )}
        >
          {d.code}
        </span>
        {!isCompact && d.credits !== null && (
          <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)]">
            {d.credits} Kr
          </span>
        )}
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
