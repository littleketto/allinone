import { asc, desc } from "drizzle-orm";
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
      .orderBy(
        asc(programs.facultyName),
        asc(programs.programName),
        desc(programs.code)
      );

    initialPrograms = rows.map((p) => ({
      id: p.id,
      code: p.code,
      facultyId: p.facultyId,
      facultyName: p.facultyName,
      planType: p.planType,
      programCode: p.programCode,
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
