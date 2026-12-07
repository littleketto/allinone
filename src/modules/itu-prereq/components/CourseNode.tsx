"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { ArrowDownRight, ArrowUpLeft } from "lucide-react";
import { cn } from "@/core/lib/utils";
import type { DiagramCourseNodeData } from "../types";

export interface CourseNodeRuntimeData extends DiagramCourseNodeData {
  highlightState?: "selected" | "ancestor" | "descendant" | "dimmed" | "normal";
  direction?: "horizontal" | "vertical";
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
  const isVertical = d.direction === "vertical";

  return (
    <div
      className={cn(
        "group relative w-[232px] cursor-pointer rounded-xl border bg-[var(--surface)] px-3 py-2 text-left shadow-xs transition-all duration-150",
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
        position={isVertical ? Position.Top : Position.Left}
        className="!h-2.5 !w-2.5 !border-0 !bg-slate-400 dark:!bg-slate-500"
      />

      <div className="mb-1 flex items-center justify-between gap-2">
        <span
          className={cn(
            "inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-bold tracking-wide",
            branchBadgeColor(d.branchCode)
          )}
        >
          {d.code}
        </span>
        {d.credits !== null && (
          <span className="text-[11px] font-medium text-[var(--text-muted)]">
            {d.credits} Kr{d.ects ? ` · ${d.ects} AKTS` : ""}
          </span>
        )}
      </div>

      <div
        className="line-clamp-2 min-h-[32px] text-[13px] font-medium leading-tight text-[var(--text)]"
        title={d.title}
      >
        {d.title}
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1" title="Ön şart sayısı">
          <ArrowUpLeft className="h-3.5 w-3.5 text-amber-500" />
          {d.prereqCount} ön şart
        </span>
        <span className="inline-flex items-center gap-1" title="Açtığı ders sayısı">
          <ArrowDownRight className="h-3.5 w-3.5 text-emerald-500" />
          {d.unlocksCount} açar
        </span>
      </div>

      <Handle
        type="source"
        position={isVertical ? Position.Bottom : Position.Right}
        className="!h-2.5 !w-2.5 !border-0 !bg-slate-400 dark:!bg-slate-500"
      />
    </div>
  );
}

export const CourseNode = memo(CourseNodeComponent);
