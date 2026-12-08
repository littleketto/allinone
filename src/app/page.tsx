import Link from "next/link";
import { ArrowRight, Layers, PlusCircle } from "lucide-react";
import { ALL_MODULES } from "@/core/registry/modules";
import { ModuleIcon } from "@/core/components/ModuleIcon";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-600 dark:text-blue-400">
          <Layers className="h-3.5 w-3.5" />
          Modüler Kişisel Platform
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          All-in-One Kontrol Paneli
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-muted)]">
          Zaman içinde yeni araçlar ekleyebileceğin merkezi çalışma alanın.
          Aşağıdaki aktif modüllerden birini seçerek hemen başlayabilirsin.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ALL_MODULES.map((mod) => (
          <Link
            key={mod.id}
            href={mod.href}
            className="group relative flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-500/50 hover:shadow-md"
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <ModuleIcon name={mod.icon} className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                  {mod.category}
                </span>
              </div>
              <h2 className="text-base font-semibold tracking-tight group-hover:text-blue-600 dark:group-hover:text-blue-400">
                {mod.name}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
                {mod.description}
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <span>Modülü Aç</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        ))}

        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/50 p-6 text-center">
          <PlusCircle className="mb-2 h-7 w-7 text-[var(--text-muted)]/60" />
          <div className="text-sm font-medium text-[var(--text-muted)]">
            Yeni Modüller Yolda
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]/80">
            Modüler mimari sayesinde yeni araçlar tek kayıtla buraya eklenir.
          </p>
        </div>
      </div>
    </div>
  );
}
