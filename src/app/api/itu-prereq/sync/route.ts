import { NextResponse } from "next/server";
import { syncProgramFromObs } from "@/modules/itu-prereq/scraper/syncService";
import {
  PILOT_KKTC_CEN,
  type ProgramSeedConfig,
} from "@/modules/itu-prereq/scraper/obsScraper";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    let config: ProgramSeedConfig = PILOT_KKTC_CEN;
    try {
      const body = await request.json();
      if (body?.facultyId && body?.programCode) {
        config = {
          facultyId: String(body.facultyId),
          facultyName: String(body.facultyName || ""),
          planType: String(body.planType || "lisans"),
          programCode: String(body.programCode),
          programName: String(body.programName || body.programCode),
          language: String(body.language || "%100 İngilizce"),
        };
      }
    } catch {
      // Empty body defaults to pilot program
    }

    const result = await syncProgramFromObs(config);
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
