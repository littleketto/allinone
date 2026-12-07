"use client";

import React, { memo } from "react";
import type { NodeProps } from "@xyflow/react";

function SemesterHeaderNodeComponent({ data }: NodeProps) {
  const { semester, count, direction } = data as {
    semester: number;
    count: number;
    direction?: "horizontal" | "vertical";
  };

  if (direction === "vertical") {
    return (
      <div className="pointer-events-none flex w-[124px] flex-col items-start justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/95 px-3 py-2.5 backdrop-blur-xs">
        <span className="text-sm font-bold tracking-tight text-[var(--text)]">
          {semester}. Yarıyıl
        </span>
        <span className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
          {count} ders
        </span>
      </div>
    );
  }

  return (
    <div className="pointer-events-none flex w-[248px] items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/95 px-3.5 py-2 backdrop-blur-xs">
      <span className="text-sm font-bold tracking-tight text-[var(--text)]">
        {semester}. Yarıyıl
      </span>
      <span className="text-[11px] font-medium text-[var(--text-muted)]">
        {count} ders
      </span>
    </div>
  );
}

export const SemesterHeaderNode = memo(SemesterHeaderNodeComponent);
