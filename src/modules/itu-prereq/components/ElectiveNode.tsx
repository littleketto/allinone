"use client";

import React, { memo } from "react";
import { type NodeProps } from "@xyflow/react";
import { Check, Layers, ChevronRight } from "lucide-react";
import { cn } from "@/core/lib/utils";
import type { DiagramElectiveNodeData } from "../types";

export interface ElectiveNodeRuntimeData extends DiagramElectiveNodeData {
  highlightState?: "selected" | "dimmed" | "normal";
  cardWidth?: number;
  nodeId?: string;
  isCompleted?: boolean;
  onToggleComplete?: (id: string) => void;
}

function ElectiveNodeComponent({ data }: NodeProps) {
  const d = data as unknown as ElectiveNodeRuntimeData;
  const state = d.highlightState ?? "normal";
  const width = d.cardWidth ?? 176;
  const isCompact = width < 130;
  const completed = Boolean(d.isCompleted);

  return (
    <div
      style={{ width }}
      className={cn(
        "group relative h-[104px] cursor-pointer rounded-xl border border-dashed bg-indigo-50/50 text-left transition-all duration-200 dark:bg-indigo-950/25",
        isCompact ? "px-2 py-2" : "px-3 py-2.5",
        state === "normal" &&
          !completed &&
          "border-indigo-400/70 hover:border-indigo-500 hover:shadow-md dark:border-indigo-500/50",
        state === "normal" &&
          completed &&
          "border-[var(--border)]/60 bg-[var(--surface)]/40 opacity-35 grayscale hover:opacity-75",
        state === "selected" &&
          "border-indigo-600 ring-2 ring-indigo-500/40 shadow-lg dark:border-indigo-400",
        state === "dimmed" && "border-indigo-300/40 opacity-25"
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
            completed
              ? "bg-[var(--surface-muted)] text-[var(--text-muted)]"
              : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
          )}
        >
          <Layers className="h-3 w-3" />
          SEÇMELİ
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {!isCompact && (
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5",
                completed ? "text-[var(--text-muted)]" : "text-indigo-500"
              )}
            />
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (d.nodeId) d.onToggleComplete?.(d.nodeId);
            }}
            title={completed ? "Tamamlandı işaretini kaldır" : "Seçmeli dersi verdim olarak işaretle"}
            aria-label="Seçmeli dersi tamamlandı işaretle"
            className={cn(
              "flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-colors",
              completed
                ? "border-slate-400/60 bg-slate-500/20 text-[var(--text-muted)] dark:border-slate-500/60"
                : "border-indigo-400/50 bg-[var(--bg)]/80 text-transparent hover:border-slate-400 hover:text-[var(--text-muted)]/60"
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
        title={d.groupName}
      >
        {d.groupName}
      </div>
    </div>
  );
}

export const ElectiveNode = memo(ElectiveNodeComponent);
