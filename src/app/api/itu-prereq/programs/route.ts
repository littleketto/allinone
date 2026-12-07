import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db, programs } from "@/core/db";

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(programs)
      .orderBy(desc(programs.code));

    return NextResponse.json({
      programs: rows.map((p) => ({
        id: p.id,
        code: p.code,
        facultyName: p.facultyName,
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
