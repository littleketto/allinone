"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Bookmark,
  Check,
  CheckCircle2,
  FolderOpen,
  RotateCcw,
  Save,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/core/lib/utils";
import {
  calculateRequiredGpa,
  formatCredits,
  formatGpa,
} from "../engine/gpaCalculator";
import type {
  AcademicStandingLevel,
  GpaSnapshot,
  OverallGpaSummary,
} from "../types";

function getStandingStyles(level: AcademicStandingLevel): {
  badge: string;
  icon: React.ReactNode;
} {
  switch (level) {
    case "high-honor":
      return {
        badge:
          "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300",
        icon: <Award className="h-3.5 w-3.5" />,
      };
    case "honor":
      return {
        badge:
          "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-300",
        icon: <Sparkles className="h-3.5 w-3.5" />,
      };
    case "good":
      return {
        badge:
          "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      };
    case "probation-credit":
      return {
        badge:
          "border-orange-500/40 bg-orange-500/12 text-orange-700 dark:text-orange-300",
        icon: <AlertTriangle className="h-3.5 w-3.5" />,
      };
    case "probation":
      return {
        badge: "border-red-500/40 bg-red-500/12 text-red-700 dark:text-red-300",
        icon: <AlertTriangle className="h-3.5 w-3.5" />,
      };
    default:
      return {
        badge:
          "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]",
        icon: null,
      };
  }
}

interface SummarySidebarProps {
  summary: OverallGpaSummary;
  snapshots: GpaSnapshot[];
  activeSnapshotId: string | null;
  onSaveSnapshot: (name: string) => void;
  onLoadSnapshot: (id: string) => void;
  onOverwriteSnapshot: (id: string) => void;
  onDeleteSnapshot: (id: string) => void;
  onClearSimulations: () => void;
  onApplySimulations: () => void;
}

function formatSnapshotDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function SummarySidebar({
  summary,
  snapshots,
  activeSnapshotId,
  onSaveSnapshot,
  onLoadSnapshot,
  onOverwriteSnapshot,
  onDeleteSnapshot,
  onClearSimulations,
  onApplySimulations,
}: SummarySidebarProps) {
  const [targetGpaInput, setTargetGpaInput] = useState("3.00");
  const [plannedCreditsInput, setPlannedCreditsInput] = useState("18");
  const [snapshotNameInput, setSnapshotNameInput] = useState("");

  const standingStyle = getStandingStyles(summary.standing.level);
  const progressPct =
    summary.totalCurriculumCredits > 0
      ? Math.min(
          100,
          Math.round(
            (summary.completedCredits / summary.totalCurriculumCredits) * 100
          )
        )
      : 0;

  const requiredResult = useMemo(() => {
    const target = Number(targetGpaInput.replace(",", "."));
    const planned = Number(plannedCreditsInput.replace(",", "."));
    return calculateRequiredGpa(
      summary.totalQualityPoints,
      summary.totalGpaCredits,
      planned,
      target
    );
  }, [
    summary.totalQualityPoints,
    summary.totalGpaCredits,
    targetGpaInput,
    plannedCreditsInput,
  ]);

  const deltaPositive = (summary.gpaDelta ?? 0) > 0.0001;
  const deltaNegative = (summary.gpaDelta ?? 0) < -0.0001;

  return (
    <aside className="space-y-4">
      {/* Main AGNO Card */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Ağırlıklı Genel Not Ortalaması
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-4xl font-bold tracking-tight">
                {formatGpa(summary.gpa)}
              </span>
              <span className="font-mono text-sm text-[var(--text-muted)]">
                / 4.00
              </span>
            </div>
          </div>

          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
              standingStyle.badge
            )}
          >
            {standingStyle.icon}
            <span>{summary.standing.label}</span>
          </span>
        </div>

        {/* Credit Limit & Standing Note */}
        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]/80 px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-muted)]">Dönemlik Kredi Hakkı</span>
            <span className="font-mono font-semibold text-[var(--text)]">
              {summary.standing.creditLimitText}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
            {summary.standing.description}
          </p>
        </div>

        {/* Credit Progress Bar */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="text-[var(--text-muted)]">Müfredat İlerlemesi</span>
            <span className="font-mono font-medium">
              {formatCredits(summary.completedCredits)} /{" "}
              {formatCredits(summary.totalCurriculumCredits)} Kr ({progressPct}%)
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300 dark:bg-blue-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Compact KPI Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              AGNO Kredisi
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold">
              {formatCredits(summary.totalGpaCredits)} Kr
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Kalan Kredi
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold">
              {formatCredits(summary.remainingCurriculumCredits)} Kr
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Başarılı Ders
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              {summary.passedCount}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Kalan (FF/VF)
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-red-600 dark:text-red-400">
              {summary.failedCount}
            </div>
          </div>
        </div>
      </div>

      {/* Retake / Upgrade Simulation Comparison Card */}
      {summary.hasSimulation && (
        <div className="rounded-2xl border border-violet-500/40 bg-violet-500/[0.06] p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
              <TrendingUp className="h-4 w-4" />
              <span>Tekrar / Yükseltme Simülasyonu</span>
            </div>
            <span className="rounded-full bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-700 dark:text-violet-300">
              {summary.simulatedCourseCount} ders
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl border border-violet-500/20 bg-[var(--surface)] px-3 py-2.5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Mevcut → Simüle AGNO
              </div>
              <div className="mt-0.5 flex items-baseline gap-2 font-mono">
                <span className="text-base text-[var(--text-muted)]">
                  {formatGpa(summary.gpa)}
                </span>
                <span className="text-violet-500">→</span>
                <span className="text-2xl font-bold text-violet-700 dark:text-violet-300">
                  {formatGpa(summary.simulatedGpa)}
                </span>
              </div>
            </div>

            {summary.gpaDelta !== null && (
              <span
                className={cn(
                  "rounded-lg px-2 py-1 font-mono text-xs font-bold",
                  deltaPositive
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : deltaNegative
                    ? "bg-red-500/15 text-red-700 dark:text-red-400"
                    : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                )}
              >
                {deltaPositive ? "+" : ""}
                {summary.gpaDelta.toFixed(2)}
              </span>
            )}
          </div>

          {summary.simulatedStanding.level !== summary.standing.level && (
            <div className="mt-2 text-[11px] text-violet-700 dark:text-violet-300">
              Yeni durum: <strong>{summary.simulatedStanding.label}</strong> (
              {summary.simulatedStanding.creditLimitText})
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={onApplySimulations}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-700"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Notlara Uygula</span>
            </button>
            <button
              type="button"
              onClick={onClearSimulations}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-violet-500/30 bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-500/10 dark:text-violet-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Temizle</span>
            </button>
          </div>
        </div>
      )}

      {/* Saved Scenarios / Snapshots Card */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Kayıtlı Durumlar (Save)</span>
          </div>
          {snapshots.length > 0 && (
            <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              {snapshots.length}
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] text-[var(--text-muted)]">
          Farklı olasılıkları denerken geri dönebilmek için mevcut notlarını
          kaydet.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveSnapshot(snapshotNameInput);
            setSnapshotNameInput("");
          }}
          className="mt-3 flex items-center gap-1.5"
        >
          <input
            type="text"
            value={snapshotNameInput}
            onChange={(e) => setSnapshotNameInput(e.target.value)}
            placeholder="Senaryo adı (örn. Mevcut Notlarım)"
            className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Kaydet</span>
          </button>
        </form>

        {snapshots.length > 0 && (
          <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
            {snapshots.map((snap) => {
              const isActive = snap.id === activeSnapshotId;
              return (
                <div
                  key={snap.id}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors",
                    isActive
                      ? "border-blue-500/40 bg-blue-500/[0.06]"
                      : "border-[var(--border)] bg-[var(--bg)]/60"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-[var(--text)]">
                        {snap.name}
                      </span>
                      <span className="shrink-0 rounded bg-blue-600/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400">
                        {formatGpa(snap.gpa)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                      {snap.gradedCount} notlu ders •{" "}
                      {formatSnapshotDate(snap.createdAt)}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onLoadSnapshot(snap.id)}
                      title="Bu kaydı yükle"
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text)] transition-colors hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      <FolderOpen className="h-3 w-3" />
                      <span>Yükle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOverwriteSnapshot(snap.id)}
                      title="Mevcut durumu bu kaydın üzerine yaz"
                      className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400"
                    >
                      <Save className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      title="Kaydı sil"
                      className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-red-500/50 hover:text-red-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Target AGNO Calculator */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <Target className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>Hedef AGNO Hesaplayıcı</span>
        </div>
        <p className="mt-1 text-[11px] text-[var(--text-muted)]">
          Alacağın yeni kredilerle hedeflediğin AGNO&apos;ya ulaşmak için gereken
          dönem ortalamasını gör.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-[11px] text-[var(--text-muted)]">
              Hedef AGNO
            </span>
            <input
              type="number"
              min={0}
              max={4}
              step={0.05}
              value={targetGpaInput}
              onChange={(e) => setTargetGpaInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono text-xs outline-none focus:border-blue-500"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-[var(--text-muted)]">
              Alınacak Kredi
            </span>
            <input
              type="number"
              min={1}
              max={150}
              step={1}
              value={plannedCreditsInput}
              onChange={(e) => setPlannedCreditsInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono text-xs outline-none focus:border-blue-500"
            />
          </label>
        </div>

        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]/80 px-3 py-2 text-xs">
          {requiredResult.status === "invalid" && (
            <span className="text-[var(--text-muted)]">
              Geçerli bir hedef (0.00–4.00) ve kredi gir.
            </span>
          )}
          {requiredResult.status === "already-achieved" && (
            <span className="text-emerald-600 dark:text-emerald-400">
              Bu hedefi zaten karşıladın veya çok rahat ulaşabilirsin.
            </span>
          )}
          {requiredResult.status === "achievable" && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">Gereken Ortalama</span>
              <span className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
                {formatGpa(requiredResult.requiredGpa)}
              </span>
            </div>
          )}
          {requiredResult.status === "impossible" && (
            <div className="text-red-600 dark:text-red-400">
              Bu krediyle mümkün değil (gereken:{" "}
              <span className="font-mono font-semibold">
                {formatGpa(requiredResult.requiredGpa)}
              </span>{" "}
              &gt; 4.00). Krediyi artırabilir veya ders tekrarı simüle edebilirsin.
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
