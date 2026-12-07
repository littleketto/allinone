"use client";

import React, { memo } from "react";
import { type NodeProps } from "@xyflow/react";
import { Layers, ChevronRight } from "lucide-react";
import { cn } from "@/core/lib/utils";
import type { DiagramElectiveNodeData } from "../types";

export interface ElectiveNodeRuntimeData extends DiagramElectiveNodeData {
  highlightState?: "selected" | "dimmed" | "normal";
}

function ElectiveNodeComponent({ data }: NodeProps) {
  const d = data as unknown as ElectiveNodeRuntimeData;
  const state = d.highlightState ?? "normal";

  return (
    <div
      className={cn(
        "group relative w-[232px] cursor-pointer rounded-xl border border-dashed bg-indigo-50/50 px-3 py-2 text-left transition-all duration-150 dark:bg-indigo-950/25",
        state === "normal" &&
          "border-indigo-400/70 hover:border-indigo-500 hover:shadow-md dark:border-indigo-500/50",
        state === "selected" &&
          "border-indigo-600 ring-2 ring-indigo-500/40 shadow-lg dark:border-indigo-400",
        state === "dimmed" && "border-indigo-300/40 opacity-25"
      )}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
          <Layers className="h-3 w-3" />
          SEÇMELİ HAVUZ
        </span>
        {d.credits !== null && (
          <span className="text-[11px] font-medium text-[var(--text-muted)]">
            {d.credits} Kr
          </span>
        )}
      </div>

      <div
        className="line-clamp-2 min-h-[32px] text-[13px] font-medium leading-tight text-[var(--text)]"
        title={d.groupName}
      >
        {d.groupName}
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
        <span>
          {d.courseCount > 0 ? `${d.courseCount} ders listele` : "Dersleri listele"}
        </span>
        <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </div>
    </div>
  );
}

export const ElectiveNode = memo(ElectiveNodeComponent);
