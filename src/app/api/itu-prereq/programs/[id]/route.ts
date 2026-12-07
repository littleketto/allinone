import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import {
  courseEquivalencies,
  courses,
  db,
  electiveGroupCourses,
  programCourses,
  programs,
} from "@/core/db";
import { buildProgramGraph } from "@/modules/itu-prereq/engine/graphBuilder";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const programId = Number(id);
    if (!Number.isInteger(programId) || programId <= 0) {
      return NextResponse.json(
        { error: "Geçersiz program ID." },
        { status: 400 }
      );
    }

    const [program] = await db
      .select()
      .from(programs)
      .where(eq(programs.id, programId))
      .limit(1);

    if (!program) {
      return NextResponse.json(
        { error: "Program bulunamadı." },
        { status: 404 }
      );
    }

    const [pcRows, elRows] = await Promise.all([
      db
        .select()
        .from(programCourses)
        .where(eq(programCourses.programId, programId)),
      db
        .select()
        .from(electiveGroupCourses)
        .where(eq(electiveGroupCourses.programId, programId)),
    ]);

    const neededCodes = new Set<string>();
    for (const pc of pcRows) {
      if (pc.courseCode) neededCodes.add(pc.courseCode);
    }
    for (const el of elRows) {
      neededCodes.add(el.courseCode);
    }

    const courseRows =
      neededCodes.size > 0
        ? await db
            .select()
            .from(courses)
            .where(inArray(courses.code, Array.from(neededCodes)))
        : [];

    const courseMap = new Map(courseRows.map((c) => [c.code, c]));
    const payload = buildProgramGraph(program, pcRows, courseMap, elRows);

    // Attach course equivalencies map for prerequisite eligibility checks
    const eqRows = await db.select().from(courseEquivalencies);
    const equivalencies: Record<string, string[]> = {};
    for (const row of eqRows) {
      if (!equivalencies[row.courseCode]) {
        equivalencies[row.courseCode] = [];
      }
      equivalencies[row.courseCode].push(row.equivalentCode);
    }
    payload.equivalencies = equivalencies;

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[GET /api/itu-prereq/programs/[id]]", err);
    return NextResponse.json(
      { error: "Program diyagram verisi oluşturulamadı." },
      { status: 500 }
    );
  }
}
