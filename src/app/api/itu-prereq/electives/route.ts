import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import {
  courses,
  db,
  electiveGroupCourses,
  programCourses,
} from "@/core/db";
import { scrapeElectiveGroup } from "@/modules/itu-prereq/scraper/obsScraper";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const programId = Number(searchParams.get("programId"));
    const groupCode = searchParams.get("groupCode")?.trim();

    if (!Number.isInteger(programId) || programId <= 0 || !groupCode) {
      return NextResponse.json(
        { error: "Geçersiz programId veya groupCode." },
        { status: 400 }
      );
    }

    // 1. Check PostgreSQL cache first
    let rows = await db
      .select()
      .from(electiveGroupCourses)
      .where(
        and(
          eq(electiveGroupCourses.programId, programId),
          eq(electiveGroupCourses.electiveGroupCode, groupCode)
        )
      );

    // 2. If not cached yet, scrape live from ITU OBS and cache forever in PostgreSQL
    if (rows.length === 0) {
      const [slot] = await db
        .select()
        .from(programCourses)
        .where(
          and(
            eq(programCourses.programId, programId),
            eq(programCourses.electiveGroupCode, groupCode)
          )
        )
        .limit(1);

      if (slot?.electiveGroupUrl) {
        const scraped = await scrapeElectiveGroup(slot.electiveGroupUrl);
        if (scraped.length > 0) {
          rows = await db
            .insert(electiveGroupCourses)
            .values(
              scraped.map((ec) => ({
                programId,
                electiveGroupCode: groupCode,
                courseCode: ec.courseCode,
                courseTitle: ec.courseTitle,
                credits: ec.credits,
                ects: ec.ects,
              }))
            )
            .returning();
        }
      }
    }

    // 3. Enrich with prerequisites from courses table
    const codes = rows.map((r) => r.courseCode);
    const courseRows =
      codes.length > 0
        ? await db.select().from(courses).where(inArray(courses.code, codes))
        : [];
    const prereqMap = new Map(
      courseRows.map((c) => [
        c.code,
        { rawPrereqText: c.rawPrereqText, prereqAst: c.prereqAst },
      ])
    );

    return NextResponse.json({
      courses: rows.map((r) => {
        const info = prereqMap.get(r.courseCode);
        return {
          courseCode: r.courseCode,
          courseTitle: r.courseTitle,
          credits: r.credits,
          ects: r.ects,
          rawPrereqText: info?.rawPrereqText || undefined,
          prereqAst: info?.prereqAst ?? null,
        };
      }),
    });
  } catch (err) {
    console.error("[GET /api/itu-prereq/electives]", err);
    return NextResponse.json(
      { error: "Seçmeli havuz dersleri alınamadı." },
      { status: 500 }
    );
  }
}
