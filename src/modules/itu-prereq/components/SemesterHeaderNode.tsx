"use client";

import React, { memo } from "react";
import type { NodeProps } from "@xyflow/react";

function SemesterHeaderNodeComponent({ data }: NodeProps) {
  const { semester, count } = data as { semester: number; count: number };
  return (
    <div className="pointer-events-none flex w-[236px] items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/90 px-3 py-1.5 backdrop-blur-xs">
      <span className="text-xs font-bold tracking-tight text-[var(--text)]">
        {semester}. Yarıyıl
      </span>
      <span className="text-[10px] font-medium text-[var(--text-muted)]">
        {count} ders
      </span>
    </div>
  );
}

export const SemesterHeaderNode = memo(SemesterHeaderNodeComponent);
