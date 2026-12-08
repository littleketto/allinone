import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, programCourses, programs } from "@/core/db";
import { semesterNumberToTermId } from "@/modules/itu-gpa/engine/gpaCalculator";
import type { ProgramCurriculumPayload } from "@/modules/itu-gpa/types";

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

    const pcRows = await db
      .select()
      .from(programCourses)
      .where(eq(programCourses.programId, programId))
      .orderBy(
        asc(programCourses.semester),
        asc(programCourses.sortOrder),
        asc(programCourses.id)
      );

    const semesterSet = new Set<number>();
    const courses = pcRows.map((pc) => {
      semesterSet.add(pc.semester);
      return {
        id: pc.id,
        termId: semesterNumberToTermId(pc.semester),
        semester: pc.semester,
        sortOrder: pc.sortOrder,
        isElective: pc.isElective,
        courseCode: pc.courseCode,
        courseTitle: pc.courseTitle,
        electiveGroupCode: pc.electiveGroupCode,
        electiveGroupName: pc.electiveGroupName,
        credits: pc.credits,
        ects: pc.ects,
      };
    });

    const payload: ProgramCurriculumPayload = {
      program: {
        id: program.id,
        code: program.code,
        facultyId: program.facultyId,
        facultyName: program.facultyName,
        planType: program.planType,
        programCode: program.programCode,
        programName: program.programName,
        planPeriod: program.planPeriod,
        language: program.language,
        sourceUrl: program.sourceUrl,
        lastSyncedAt: program.lastSyncedAt
          ? program.lastSyncedAt.toISOString()
          : null,
      },
      courses,
      semesters: Array.from(semesterSet).sort((a, b) => a - b),
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[GET /api/itu-gpa/programs/[id]]", err);
    return NextResponse.json(
      { error: "Program müfredat verisi okunamadı." },
      { status: 500 }
    );
  }
}
