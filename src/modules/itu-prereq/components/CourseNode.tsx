"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Check, Lock } from "lucide-react";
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

function CourseNodeComponent({ data }: NodeProps) {
  const d = data as unknown as CourseNodeRuntimeData;
  const state = d.highlightState ?? "normal";
  const width = d.cardWidth ?? 176;
  const isCompact = width < 130;

  const completed = Boolean(d.isCompleted);
  const eligible = d.isEligible ?? true;
  const unlocked = !completed && eligible;
  const locked = !completed && !eligible;

  return (
    <div
      style={{
        width,
        ...(state === "normal" && completed
          ? { borderColor: "rgba(16, 185, 129, 0.30)", borderWidth: "1px" }
          : state === "normal" && unlocked
          ? { borderColor: "rgba(59, 130, 246, 0.55)", borderWidth: "1.5px" }
          : state === "normal" && locked
          ? { borderColor: "rgba(255, 255, 255, 0.08)", borderWidth: "1px" }
          : {}),
      }}
      className={cn(
        "group relative flex h-[94px] cursor-pointer flex-col justify-between rounded-lg border border-solid text-left transition-all duration-150",
        "dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]",
        isCompact ? "px-2 py-1.5" : "px-2.5 py-2",
        // Status-driven backgrounds
        state === "normal" &&
          completed &&
          "bg-emerald-50 dark:bg-[#0F1D19]",
        state === "normal" &&
          unlocked &&
          "bg-blue-50/80 dark:bg-[#131D31]",
        state === "normal" &&
          locked &&
          "bg-white dark:bg-[#12151C]",
        // Chain highlight overrides
        state === "selected" &&
          "border-blue-500 bg-blue-50 ring-1 ring-blue-500/60 shadow-lg dark:bg-[#131D31]",
        state === "ancestor" &&
          "border-amber-500/75 bg-amber-50/80 ring-1 ring-amber-500/35 dark:bg-[#1D1810]",
        state === "descendant" &&
          "border-emerald-500/75 bg-emerald-50/80 ring-1 ring-emerald-500/35 dark:bg-[#0F1D19]",
        state === "dimmed" &&
          "border-slate-200 bg-white opacity-25 dark:border-white/[0.06] dark:bg-[#12151C]"
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-1.5 !w-1.5 !border-0 !bg-zinc-500/70"
      />

      {/* Top row: Neutral monospace code + lock/check */}
      <div className="flex items-center justify-between gap-1">
        <span
          className={cn(
            "inline-flex items-center truncate rounded border border-slate-200 bg-slate-100 font-mono font-semibold tracking-tight text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300",
            isCompact ? "px-1 py-0.5 text-[10px]" : "px-1.5 py-0.5 text-[11px]"
          )}
        >
          {d.code}
        </span>

        <div className="flex shrink-0 items-center gap-1">
          {locked && (
            <span
              title="Ön şartı henüz tamamlanmadı (Kilitli)"
              className="text-amber-500/80"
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
                ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-400"
                : "border-slate-300 bg-transparent text-transparent hover:border-emerald-400/50 hover:text-emerald-400/60 dark:border-white/15"
            )}
          >
            <Check className="h-2.5 w-2.5 stroke-[2.75]" />
          </button>
        </div>
      </div>

      {/* Middle: Course Title */}
      <div
        className={cn(
          "font-medium leading-snug",
          isCompact ? "line-clamp-2 text-[10.5px]" : "line-clamp-2 text-[11.5px]",
          completed
            ? "text-slate-700 dark:text-slate-200"
            : locked
            ? "text-slate-500 dark:text-slate-400"
            : "text-slate-900 dark:text-slate-100"
        )}
        title={d.title}
      >
        {d.title}
      </div>

      {/* Footer: Monospace Credit + Eligible Pill */}
      <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
        <span>{d.credits !== null ? `${d.credits} Kr` : "—"}</span>
        {unlocked && !isCompact && (
          <span className="rounded-full bg-blue-500/15 px-2 py-0.5 font-sans text-[11px] font-medium leading-none text-blue-600 dark:text-blue-300">
            Alınabilir
          </span>
        )}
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
