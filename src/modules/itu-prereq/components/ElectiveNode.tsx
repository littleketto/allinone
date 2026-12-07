"use client";

import React, { memo } from "react";
import { type NodeProps } from "@xyflow/react";
import { Layers, ChevronRight } from "lucide-react";
import { cn } from "@/core/lib/utils";
import type { DiagramElectiveNodeData } from "../types";

export interface ElectiveNodeRuntimeData extends DiagramElectiveNodeData {
  highlightState?: "selected" | "dimmed" | "normal";
  cardWidth?: number;
}

function ElectiveNodeComponent({ data }: NodeProps) {
  const d = data as unknown as ElectiveNodeRuntimeData;
  const state = d.highlightState ?? "normal";
  const width = d.cardWidth ?? 176;
  const isCompact = width < 130;

  return (
    <div
      style={{ width }}
      className={cn(
        "group relative h-[104px] cursor-pointer rounded-xl border border-dashed bg-indigo-50/50 text-left transition-all duration-150 dark:bg-indigo-950/25",
        isCompact ? "px-2 py-2" : "px-3 py-2.5",
        state === "normal" &&
          "border-indigo-400/70 hover:border-indigo-500 hover:shadow-md dark:border-indigo-500/50",
        state === "selected" &&
          "border-indigo-600 ring-2 ring-indigo-500/40 shadow-lg dark:border-indigo-400",
        state === "dimmed" && "border-indigo-300/40 opacity-25"
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
          <Layers className="h-3 w-3" />
          SEÇMELİ
        </span>
        {!isCompact && (
          <ChevronRight className="h-3.5 w-3.5 text-indigo-500 transition-transform group-hover:translate-x-0.5" />
        )}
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
