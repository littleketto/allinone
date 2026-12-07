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
        "group relative flex h-[94px] cursor-pointer flex-col justify-between rounded-lg border border-dashed bg-white text-left transition-all duration-150 dark:bg-[#13161C]",
        "dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]",
        isCompact ? "px-2 py-1.5" : "px-2.5 py-2",
        state === "normal" &&
          !completed &&
          "border-indigo-400/40 hover:border-indigo-400/70 dark:border-indigo-400/30 dark:hover:border-indigo-400/60",
        state === "normal" &&
          completed &&
          "border-emerald-500/20 bg-emerald-500/[0.04] opacity-35 hover:opacity-75 dark:bg-emerald-500/[0.04]",
        state === "selected" &&
          "border-indigo-500 ring-1 ring-indigo-500/50 shadow-lg",
        state === "dimmed" && "border-white/[0.06] opacity-25"
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 rounded border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
          <Layers className="h-2.5 w-2.5" />
          SEÇMELİ
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (d.nodeId) d.onToggleComplete?.(d.nodeId);
          }}
          title={
            completed
              ? "Tamamlandı işaretini kaldır"
              : "Seçmeli dersi verdim olarak işaretle"
          }
          aria-label="Seçmeli dersi tamamlandı işaretle"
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

      <div
        className={cn(
          "font-medium leading-snug text-slate-800 dark:text-zinc-100",
          isCompact ? "line-clamp-2 text-[10.5px]" : "line-clamp-2 text-[11.5px]"
        )}
        title={d.groupName}
      >
        {d.groupName}
      </div>

      <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 dark:text-zinc-500">
        <span>{d.credits !== null ? `${d.credits} Kr` : "—"}</span>
        {!isCompact && (
          <span className="inline-flex items-center gap-0.5 font-sans text-[10px] text-indigo-400/80">
            Havuz
            <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        )}
      </div>
    </div>
  );
}

export const ElectiveNode = memo(ElectiveNodeComponent);
