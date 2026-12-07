import { NextResponse } from "next/server";
import { syncProgramFromObs } from "@/modules/itu-prereq/scraper/syncService";
import { PILOT_KKTC_CEN } from "@/modules/itu-prereq/scraper/obsScraper";

export const maxDuration = 60;

export async function POST() {
  try {
    const result = await syncProgramFromObs(PILOT_KKTC_CEN);
    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    console.error("[POST /api/itu-prereq/sync]", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "İTÜ ÖBS senkronizasyonu başarısız oldu.",
      },
      { status: 500 }
    );
  }
}
