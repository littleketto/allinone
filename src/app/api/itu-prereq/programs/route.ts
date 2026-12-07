import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db, programs } from "@/core/db";

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(programs)
      .orderBy(
        asc(programs.facultyName),
        asc(programs.programName),
        desc(programs.code)
      );

    return NextResponse.json({
      programs: rows.map((p) => ({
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
      })),
    });
  } catch (err) {
    console.error("[GET /api/itu-prereq/programs]", err);
    return NextResponse.json(
      { error: "Program listesi okunamadı." },
      { status: 500 }
    );
  }
}
