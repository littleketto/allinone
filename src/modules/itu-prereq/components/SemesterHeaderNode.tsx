"use client";

import React, { memo } from "react";
import type { NodeProps } from "@xyflow/react";

function SemesterHeaderNodeComponent({ data }: NodeProps) {
  const { semester, count, totalCredits } = data as {
    semester: number;
    count: number;
    totalCredits?: number;
  };

  const formattedCredits =
    typeof totalCredits === "number"
      ? Number.isInteger(totalCredits)
        ? String(totalCredits)
        : totalCredits.toFixed(1)
      : null;

  return (
    <div className="pointer-events-none flex w-[108px] flex-col justify-center rounded-lg border border-slate-200 bg-white/90 px-2.5 py-2 backdrop-blur-xs dark:border-white/[0.08] dark:bg-[#13161C]/90 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      <span className="text-xs font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
        {semester}. Yarıyıl
      </span>
      <div className="mt-1 flex items-center justify-between gap-1 font-mono text-[10px] text-slate-500 dark:text-zinc-500">
        <span>{count} ders</span>
        {formattedCredits !== null && (
          <span className="font-medium text-slate-700 dark:text-zinc-300">
            {formattedCredits} Kr
          </span>
        )}
      </div>
    </div>
  );
}

export const SemesterHeaderNode = memo(SemesterHeaderNodeComponent);
