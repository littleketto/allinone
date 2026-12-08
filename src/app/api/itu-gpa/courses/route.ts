import { NextResponse } from "next/server";
import { asc, ilike, inArray, or, sql } from "drizzle-orm";
import {
  courses,
  db,
  electiveGroupCourses,
  programCourses,
} from "@/core/db";

export interface CourseSearchItem {
  code: string;
  title: string;
  credits: number | null;
  ects: number | null;
  branchCode: string;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = (searchParams.get("q") ?? "").trim();
    const limitParam = Number(searchParams.get("limit") ?? 40);
    const limit = Number.isFinite(limitParam)
      ? Math.min(80, Math.max(1, Math.round(limitParam)))
      : 40;

    const normalizedNoSpace = rawQuery.replace(/\s+/g, "");

    const matchedCourses = rawQuery
      ? await db
          .select({
            code: courses.code,
            title: courses.title,
            credits: courses.credits,
            ects: courses.ects,
            branchCode: courses.branchCode,
          })
          .from(courses)
          .where(
            or(
              ilike(courses.code, `%${rawQuery}%`),
              ilike(courses.title, `%${rawQuery}%`),
              sql`replace(${courses.code}, ' ', '') ilike ${`%${normalizedNoSpace}%`}`
            )
          )
          .orderBy(asc(courses.code))
          .limit(limit)
      : await db
          .select({
            code: courses.code,
            title: courses.title,
            credits: courses.credits,
            ects: courses.ects,
            branchCode: courses.branchCode,
          })
          .from(courses)
          .orderBy(asc(courses.code))
          .limit(limit);

    // Fill missing credits/ects from program_courses & elective_group_courses
    const missingCodes = matchedCourses
      .filter((c) => c.credits === null)
      .map((c) => c.code);

    const creditFallback = new Map<
      string,
      { credits: number | null; ects: number | null }
    >();

    if (missingCodes.length > 0) {
      const [pcCredits, elCredits] = await Promise.all([
        db
          .select({
            code: programCourses.courseCode,
            credits: programCourses.credits,
            ects: programCourses.ects,
          })
          .from(programCourses)
          .where(
            inArray(programCourses.courseCode, missingCodes)
          ),
        db
          .select({
            code: electiveGroupCourses.courseCode,
            credits: electiveGroupCourses.credits,
            ects: electiveGroupCourses.ects,
          })
          .from(electiveGroupCourses)
          .where(
            inArray(electiveGroupCourses.courseCode, missingCodes)
          ),
      ]);

      for (const row of [...pcCredits, ...elCredits]) {
        if (!row.code || row.credits === null) continue;
        if (!creditFallback.has(row.code)) {
          creditFallback.set(row.code, {
            credits: row.credits,
            ects: row.ects,
          });
        }
      }
    }

    const items: CourseSearchItem[] = matchedCourses.map((c) => {
      const fb = creditFallback.get(c.code);
      return {
        code: c.code,
        title: c.title,
        credits: c.credits ?? fb?.credits ?? null,
        ects: c.ects ?? fb?.ects ?? null,
        branchCode: c.branchCode,
      };
    });

    return NextResponse.json({ courses: items });
  } catch (err) {
    console.error("[GET /api/itu-gpa/courses]", err);
    return NextResponse.json(
      { error: "Ders listesi aranamadı." },
      { status: 500 }
    );
  }
}
