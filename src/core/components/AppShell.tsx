"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GitFork,
  LayoutGrid,
  Menu,
  Moon,
  Sun,
  X,
  Sparkles,
  Calendar,
  BookOpen,
} from "lucide-react";
import { ALL_MODULES, type ModuleIconName } from "@/core/registry/modules";
import { cn } from "@/core/lib/utils";

function ModuleIcon({
  name,
  className,
}: {
  name: ModuleIconName;
  className?: string;
}) {
  switch (name) {
    case "git-fork":
      return <GitFork className={className} />;
    case "calendar":
      return <Calendar className={className} />;
    case "book-open":
      return <BookOpen className={className} />;
    default:
      return <LayoutGrid className={className} />;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("allinone-theme");
    const prefersDark =
      saved === "dark" ||
      (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setIsDark(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("allinone-theme", next ? "dark" : "light");
  };

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-4">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 font-semibold tracking-tight"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <div className="text-sm font-bold">All-in-One</div>
            <div className="text-[11px] font-normal text-[var(--text-muted)]">
              Kişisel Platform
            </div>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] lg:hidden"
          aria-label="Menüyü kapat"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            pathname === "/"
              ? "bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
              : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
          )}
        >
          <LayoutGrid className="h-4 w-4 shrink-0" />
          <span>Ana Panel</span>
        </Link>

        <div className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Modüller
        </div>

        {ALL_MODULES.map((mod) => {
          const active = pathname.startsWith(mod.href);
          return (
            <Link
              key={mod.id}
              href={mod.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
                  : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
              )}
            >
              <span className="flex items-center gap-2.5 truncate">
                <ModuleIcon name={mod.icon} className="h-4 w-4 shrink-0" />
                <span className="truncate">{mod.name}</span>
              </span>
              {mod.badge && (
                <span className="rounded-md bg-blue-600/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                  {mod.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border)] p-3">
        <button
          onClick={toggleTheme}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
        >
          <span className="flex items-center gap-2.5">
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-600" />
            )}
            <span>{isDark ? "Aydınlık Tema" : "Karanlık Tema"}</span>
          </span>
        </button>
      </div>
    </div>
  );

  const isModulePage = pathname !== "/";

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Sidebar (only on home dashboard) */}
      {!isModulePage && (
        <aside className="hidden w-64 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] lg:block">
          {navContent}
        </aside>
      )}

      {/* Mobile Drawer (only on home dashboard) */}
      {!isModulePage && mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[var(--surface)] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Mobile Header (only on home dashboard) */}
        {!isModulePage && (
          <header className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-3 lg:hidden">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
                aria-label="Menüyü aç"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="text-sm font-bold tracking-tight">All-in-One</span>
            </div>
            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              aria-label="Temayı değiştir"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </header>
        )}

        <main className="min-h-0 flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
