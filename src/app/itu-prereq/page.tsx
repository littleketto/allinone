import { desc } from "drizzle-orm";
import { db, programs } from "@/core/db";
import { PrereqDiagramView } from "@/modules/itu-prereq/components/PrereqDiagramView";
import type { ProgramSummary } from "@/modules/itu-prereq/types";

export const dynamic = "force-dynamic";

export default async function ItuPrereqPage() {
  let initialPrograms: ProgramSummary[] = [];

  try {
    const rows = await db
      .select()
      .from(programs)
      .orderBy(desc(programs.code));

    initialPrograms = rows.map((p) => ({
      id: p.id,
      code: p.code,
      facultyName: p.facultyName,
      programName: p.programName,
      planPeriod: p.planPeriod,
      language: p.language,
      sourceUrl: p.sourceUrl,
      lastSyncedAt: p.lastSyncedAt ? p.lastSyncedAt.toISOString() : null,
    }));
  } catch (err) {
    console.error("[ItuPrereqPage] DB read failed:", err);
  }

  return <PrereqDiagramView initialPrograms={initialPrograms} />;
}
