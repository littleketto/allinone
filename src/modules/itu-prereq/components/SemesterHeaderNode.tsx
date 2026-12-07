"use client";

import React, { memo } from "react";
import type { NodeProps } from "@xyflow/react";

function SemesterHeaderNodeComponent({ data }: NodeProps) {
  const { semester, count } = data as {
    semester: number;
    count: number;
  };

  return (
    <div className="pointer-events-none flex w-[96px] flex-col items-start justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/95 px-2.5 py-2 backdrop-blur-xs">
      <span className="text-xs font-bold tracking-tight text-[var(--text)]">
        {semester}. Yarıyıl
      </span>
      <span className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
        {count} ders
      </span>
    </div>
  );
}

export const SemesterHeaderNode = memo(SemesterHeaderNodeComponent);
