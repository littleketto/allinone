"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { ElectiveCourseItem } from "@/modules/itu-prereq/types";
import { formatCredits } from "../engine/gpaCalculator";

interface ElectivePickerModalProps {
  open: boolean;
  programId: number;
  groupCode: string;
  groupName: string;
  cachedCourses?: ElectiveCourseItem[];
  onCacheLoaded: (groupCode: string, courses: ElectiveCourseItem[]) => void;
  onSelect: (course: ElectiveCourseItem) => void;
  onClose: () => void;
}

export function ElectivePickerModal({
  open,
  programId,
  groupCode,
  groupName,
  cachedCourses,
  onCacheLoaded,
  onSelect,
  onClose,
}: ElectivePickerModalProps) {
  const [courses, setCourses] = useState<ElectiveCourseItem[]>(
    cachedCourses ?? []
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setError(null);

    if (cachedCourses && cachedCourses.length > 0) {
      setCourses(cachedCourses);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setCourses([]);

    fetch(
      `/api/itu-prereq/electives?programId=${programId}&groupCode=${encodeURIComponent(
        groupCode
      )}`
    )
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Seçmeli havuz yüklenemedi.");
        }
        return res.json();
      })
      .then((data: { courses?: ElectiveCourseItem[] }) => {
        if (cancelled) return;
        const list = Array.isArray(data.courses) ? data.courses : [];
        setCourses(list);
        onCacheLoaded(groupCode, list);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Bir hata oluştu.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, programId, groupCode, cachedCourses, onCacheLoaded]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.courseCode.toLocaleLowerCase("tr-TR").includes(q) ||
        c.courseTitle.toLocaleLowerCase("tr-TR").includes(q)
    );
  }, [courses, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-blue-600/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                {groupCode}
              </span>
              <h3 className="truncate text-sm font-semibold">
                {groupName || "Seçmeli Ders Havuzu"}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Aldığın seçmeli dersi seçtiğinde kodu, adı ve kredisi satıra otomatik
              dolar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[var(--border)] px-4 py-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ders kodu veya adı ara (örn. BLG, ITB, SNT)..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-blue-500"
              autoFocus
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Seçmeli havuz yükleniyor...</span>
            </div>
          ) : error ? (
            <div className="py-10 text-center text-xs text-red-500">{error}</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              {courses.length === 0
                ? "Bu seçmeli havuzda kayıtlı ders bulunamadı."
                : "Aramana uygun ders bulunamadı."}
            </div>
          ) : (
            <div className="space-y-1">
              {filtered.map((item) => (
                <button
                  key={item.courseCode}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {item.courseCode}
                    </div>
                    <div className="truncate text-xs text-[var(--text)]">
                      {item.courseTitle}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[11px] text-[var(--text-muted)]">
                    {item.credits !== null ? `${formatCredits(item.credits)} Kr` : "—"}
                    {item.ects !== null && (
                      <span className="ml-1.5 opacity-70">
                        {formatCredits(item.ects)} AKTS
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
