"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { CourseSearchItem } from "@/app/api/itu-gpa/courses/route";
import { formatCredits } from "../engine/gpaCalculator";

const QUICK_BRANCHES = ["ITB", "SNT", "BLG", "CEN", "MAT", "FIZ", "ING"];

interface CoursePickerModalProps {
  open: boolean;
  termLabel: string;
  onSelect: (course: CourseSearchItem) => void;
  onClose: () => void;
}

export function CoursePickerModal({
  open,
  termLabel,
  onSelect,
  onClose,
}: CoursePickerModalProps) {
  const [query, setQuery] = useState("");
  const [courses, setCourses] = useState<CourseSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);

      fetch(
        `/api/itu-gpa/courses?q=${encodeURIComponent(query.trim())}&limit=50`,
        { signal: controller.signal }
      )
        .then(async (res) => {
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error || "Dersler yüklenemedi.");
          }
          return res.json();
        })
        .then((data: { courses?: CourseSearchItem[] }) => {
          setCourses(Array.isArray(data.courses) ? data.courses : []);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setError(err instanceof Error ? err.message : "Bir hata oluştu.");
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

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
            <h3 className="truncate text-sm font-semibold">
              {termLabel} — İTÜ Ders Seç
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Veritabanındaki gerçek İTÜ derslerinden kod veya isimle arayıp seç.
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

        <div className="space-y-2 border-b border-[var(--border)] px-4 py-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ders kodu veya adı ara (örn. ITB 205, SNT, BLG 311E)..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-blue-500"
              autoFocus
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[10px] font-medium text-[var(--text-muted)]">
              Hızlı:
            </span>
            {QUICK_BRANCHES.map((branch) => (
              <button
                key={branch}
                type="button"
                onClick={() => setQuery(branch)}
                className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-muted)] transition-colors hover:border-blue-500/40 hover:text-blue-600 dark:hover:text-blue-400"
              >
                {branch}
              </button>
            ))}
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="ml-auto text-[10px] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                Temizle
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Dersler aranıyor...</span>
            </div>
          ) : error ? (
            <div className="py-10 text-center text-xs text-red-500">{error}</div>
          ) : courses.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              Aramana uygun İTÜ dersi bulunamadı.
            </div>
          ) : (
            <div className="space-y-1">
              {courses.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {item.code}
                    </div>
                    <div className="truncate text-xs text-[var(--text)]">
                      {item.title}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[11px] text-[var(--text-muted)]">
                    {item.credits !== null
                      ? `${formatCredits(item.credits)} Kr`
                      : "3 Kr*"}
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
