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
    <div className="pointer-events-none flex w-[108px] flex-col justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/95 px-2.5 py-2 backdrop-blur-xs">
      <span className="text-xs font-bold tracking-tight text-[var(--text)]">
        {semester}. Yarıyıl
      </span>
      <div className="mt-1 flex items-center justify-between gap-1 text-[10px] font-medium text-[var(--text-muted)]">
        <span>{count} ders</span>
        {formattedCredits !== null && (
          <span className="font-semibold text-[var(--text)]/80">
            {formattedCredits} Kr
          </span>
        )}
      </div>
    </div>
  );
}

export const SemesterHeaderNode = memo(SemesterHeaderNodeComponent);
