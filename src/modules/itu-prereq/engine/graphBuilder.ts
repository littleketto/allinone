import type {
  CourseRow,
  ElectiveGroupCourseRow,
  ProgramCourseRow,
  ProgramRow,
} from "@/core/db/schema";
import { resolveCurriculumEdges } from "../parser/prereqParser";
import type {
  DiagramEdge,
  DiagramNode,
  ElectiveCourseItem,
  ProgramGraphPayload,
} from "../types";

const COLUMN_WIDTH = 280;
const CARD_HEIGHT = 112;
const VERTICAL_GAP = 22;
const TOP_OFFSET = 56;

export function buildProgramGraph(
  program: ProgramRow,
  programCourseRows: ProgramCourseRow[],
  courseMap: Map<string, CourseRow>,
  electiveRows: ElectiveGroupCourseRow[]
): ProgramGraphPayload {
  // Group elective items by electiveGroupCode
  const electivesByGroup = new Map<string, ElectiveCourseItem[]>();
  for (const row of electiveRows) {
    const list = electivesByGroup.get(row.electiveGroupCode) ?? [];
    const courseInfo = courseMap.get(row.courseCode);
    list.push({
      courseCode: row.courseCode,
      courseTitle: row.courseTitle,
      credits: row.credits,
      ects: row.ects,
      rawPrereqText: courseInfo?.rawPrereqText || undefined,
      prereqAst: courseInfo?.prereqAst ?? null,
    });
    electivesByGroup.set(row.electiveGroupCode, list);
  }

  // Collect all compulsory curriculum course codes
  const compulsoryCodes = new Set<string>();
  for (const pc of programCourseRows) {
    if (!pc.isElective && pc.courseCode) {
      compulsoryCodes.add(pc.courseCode);
    }
  }

  // Build edges first so we can attach prereqCount / unlocksCount onto each node
  const edges: DiagramEdge[] = [];
  const prereqCounts = new Map<string, number>();
  const unlocksCounts = new Map<string, number>();
  const seenEdges = new Set<string>();

  for (const pc of programCourseRows) {
    if (pc.isElective || !pc.courseCode) continue;
    const course = courseMap.get(pc.courseCode);
    if (!course?.prereqAst) continue;

    const links = resolveCurriculumEdges(course.prereqAst, compulsoryCodes);
    for (const link of links) {
      if (link.sourceCode === pc.courseCode) continue; // guard self-loop
      const edgeKey = `${link.sourceCode}->${pc.courseCode}`;
      if (seenEdges.has(edgeKey)) continue;
      seenEdges.add(edgeKey);

      edges.push({
        id: edgeKey,
        source: link.sourceCode,
        target: pc.courseCode,
        relation: link.relation,
        minGrade: link.minGrade,
        label: link.relation === "OR" ? "VEYA" : undefined,
      });

      prereqCounts.set(pc.courseCode, (prereqCounts.get(pc.courseCode) ?? 0) + 1);
      unlocksCounts.set(
        link.sourceCode,
        (unlocksCounts.get(link.sourceCode) ?? 0) + 1
      );
    }
  }

  // Group curriculum items by semester
  const bySemester = new Map<number, ProgramCourseRow[]>();
  for (const pc of programCourseRows) {
    const arr = bySemester.get(pc.semester) ?? [];
    arr.push(pc);
    bySemester.set(pc.semester, arr);
  }

  const semesters = Array.from(bySemester.keys()).sort((a, b) => a - b);
  const nodes: DiagramNode[] = [];
  const seenNodeIds = new Set<string>();

  let totalCompulsory = 0;
  let totalElectiveSlots = 0;

  semesters.forEach((sem, colIndex) => {
    const rows = (bySemester.get(sem) ?? []).sort(
      (a, b) => a.sortOrder - b.sortOrder
    );

    let rowIndex = 0;
    for (const pc of rows) {
      const x = colIndex * COLUMN_WIDTH;
      const y = TOP_OFFSET + rowIndex * (CARD_HEIGHT + VERTICAL_GAP);

      if (pc.isElective) {
        const nodeId = `elective_${pc.id}`;
        const groupCode = pc.electiveGroupCode || nodeId;
        const poolCourses = electivesByGroup.get(groupCode) ?? [];

        nodes.push({
          id: nodeId,
          type: "electiveNode",
          position: { x, y },
          data: {
            kind: "elective",
            groupCode,
            groupName: pc.electiveGroupName || pc.courseTitle,
            semester: sem,
            credits: pc.credits,
            ects: pc.ects,
            courseCount: poolCourses.length,
            courses: poolCourses,
          },
        });
        totalElectiveSlots++;
        rowIndex++;
      } else if (pc.courseCode && !seenNodeIds.has(pc.courseCode)) {
        seenNodeIds.add(pc.courseCode);
        const course = courseMap.get(pc.courseCode);

        nodes.push({
          id: pc.courseCode,
          type: "courseNode",
          position: { x, y },
          data: {
            kind: "course",
            code: pc.courseCode,
            title: pc.courseTitle || course?.title || pc.courseCode,
            semester: sem,
            credits: pc.credits ?? course?.credits ?? null,
            ects: pc.ects ?? course?.ects ?? null,
            branchCode: course?.branchCode || pc.courseCode.split(" ")[0] || "",
            rawPrereqText: course?.rawPrereqText || "",
            prereqAst: course?.prereqAst ?? null,
            prereqCount: prereqCounts.get(pc.courseCode) ?? 0,
            unlocksCount: unlocksCounts.get(pc.courseCode) ?? 0,
          },
        });
        totalCompulsory++;
        rowIndex++;
      }
    }
  });

  return {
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
    nodes,
    edges,
    semesters,
    equivalencies: {},
    stats: {
      totalCompulsory,
      totalElectiveSlots,
      totalEdges: edges.length,
    },
  };
}
