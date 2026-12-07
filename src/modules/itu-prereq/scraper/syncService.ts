import { eq } from "drizzle-orm";
import {
  courses,
  db,
  electiveGroupCourses,
  programCourses,
  programs,
} from "@/core/db";
import {
  discoverProgramPlans,
  fetchBranchIdMap,
  mapWithConcurrency,
  PILOT_KKTC_CEN,
  scrapeBranchPrerequisites,
  scrapeElectiveGroup,
  scrapePlanDetail,
  type ProgramSeedConfig,
} from "./obsScraper";
import { extractBranchCode } from "../parser/prereqParser";

export interface SyncResult {
  syncedPrograms: {
    id: number;
    code: string;
    planPeriod: string;
    compulsoryCount: number;
    electiveSlotsCount: number;
    electivePoolCoursesCount: number;
  }[];
  syncedBranchesCount: number;
  syncedCoursesCount: number;
}

/**
 * Scrapes all curriculum periods for a given ITU program config (default: KKTC Computer Engineering),
 * fetches all elective group course lists and referenced branch prerequisites,
 * and upserts everything into PostgreSQL.
 */
export async function syncProgramFromObs(
  config: ProgramSeedConfig = PILOT_KKTC_CEN
): Promise<SyncResult> {
  const discoveredPlans = await discoverProgramPlans(config);
  if (discoveredPlans.length === 0) {
    throw new Error(
      `İTÜ ÖBS üzerinde ${config.programCode} için ders planı bulunamadı.`
    );
  }

  // 1. Scrape every discovered plan detail (e.g. 2021-2026 & 2026+)
  const planDetails = await mapWithConcurrency(
    discoveredPlans,
    2,
    async (plan) => {
      const detail = await scrapePlanDetail(plan.detailUrl);
      return { plan, detail };
    }
  );

  // 2. Collect unique elective group URLs and scrape their course lists
  const electiveUrlMap = new Map<string, string>(); // groupCode -> url
  for (const { detail } of planDetails) {
    for (const item of detail.items) {
      if (item.isElective && item.electiveGroupCode && item.electiveGroupUrl) {
        electiveUrlMap.set(item.electiveGroupCode, item.electiveGroupUrl);
      }
    }
  }

  const electiveEntries = Array.from(electiveUrlMap.entries());
  const electiveResults = await mapWithConcurrency(
    electiveEntries,
    3,
    async ([groupCode, url]) => {
      try {
        const list = await scrapeElectiveGroup(url);
        return { groupCode, list };
      } catch {
        return { groupCode, list: [] };
      }
    }
  );

  const electivesByGroup = new Map(
    electiveResults.map((r) => [r.groupCode, r.list])
  );

  // 3. Collect all branch codes referenced in compulsory courses & elective pools
  const branchCodes = new Set<string>();
  const discoveredCourses = new Map<
    string,
    { title: string; credits: number | null; ects: number | null }
  >();

  for (const { detail } of planDetails) {
    for (const item of detail.items) {
      if (!item.isElective && item.courseCode) {
        const br = extractBranchCode(item.courseCode);
        if (br) branchCodes.add(br);
        discoveredCourses.set(item.courseCode, {
          title: item.courseTitle,
          credits: item.credits,
          ects: item.ects,
        });
      }
    }
  }

  for (const list of electivesByGroup.values()) {
    for (const ec of list) {
      const br = extractBranchCode(ec.courseCode);
      if (br) branchCodes.add(br);
      if (!discoveredCourses.has(ec.courseCode)) {
        discoveredCourses.set(ec.courseCode, {
          title: ec.courseTitle,
          credits: ec.credits,
          ects: ec.ects,
        });
      }
    }
  }

  // 4. Fetch branch -> ID map and scrape prerequisites for all referenced branches
  const branchIdMap = await fetchBranchIdMap();
  const branchesToFetch = Array.from(branchCodes)
    .map((code) => ({ code, id: branchIdMap.get(code) }))
    .filter((b): b is { code: string; id: string } => Boolean(b.id));

  const prereqLists = await mapWithConcurrency(
    branchesToFetch,
    3,
    async ({ code, id }) => {
      try {
        return await scrapeBranchPrerequisites(code, id);
      } catch {
        return [];
      }
    }
  );

  // Build unified course upsert map
  const now = new Date();
  const courseUpsertMap = new Map<
    string,
    {
      code: string;
      title: string;
      credits: number | null;
      ects: number | null;
      branchCode: string;
      rawPrereqText: string;
      prereqAst: ReturnType<typeof Object> | null;
    }
  >();

  // First seed from curriculum & electives
  for (const [code, info] of discoveredCourses.entries()) {
    courseUpsertMap.set(code, {
      code,
      title: info.title,
      credits: info.credits,
      ects: info.ects,
      branchCode: extractBranchCode(code),
      rawPrereqText: "",
      prereqAst: null,
    });
  }

  // Merge scraped prerequisites
  for (const entries of prereqLists) {
    for (const entry of entries) {
      const existing = courseUpsertMap.get(entry.code);
      courseUpsertMap.set(entry.code, {
        code: entry.code,
        title: existing?.title || entry.title,
        credits: existing?.credits ?? null,
        ects: existing?.ects ?? null,
        branchCode: entry.branchCode,
        rawPrereqText: entry.rawPrereqText,
        prereqAst: entry.prereqAst,
      });
    }
  }

  // 5. Persist courses into PostgreSQL (batched upserts)
  const courseValues = Array.from(courseUpsertMap.values());
  const BATCH_SIZE = 100;
  for (let i = 0; i < courseValues.length; i += BATCH_SIZE) {
    const batch = courseValues.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map((c) =>
        db
          .insert(courses)
          .values({
            code: c.code,
            title: c.title,
            credits: c.credits,
            ects: c.ects,
            branchCode: c.branchCode,
            rawPrereqText: c.rawPrereqText,
            prereqAst: c.prereqAst as typeof courses.$inferInsert.prereqAst,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: courses.code,
            set: {
              title: c.title,
              credits: c.credits,
              ects: c.ects,
              branchCode: c.branchCode,
              rawPrereqText: c.rawPrereqText,
              prereqAst: c.prereqAst as typeof courses.$inferInsert.prereqAst,
              updatedAt: now,
            },
          })
      )
    );
  }

  // 6. Persist each curriculum program, its program_courses, and elective_group_courses
  const syncedPrograms: SyncResult["syncedPrograms"] = [];

  for (const { plan, detail } of planDetails) {
    const [programRow] = await db
      .insert(programs)
      .values({
        code: plan.code,
        facultyName: config.facultyName,
        programName: config.programName,
        planPeriod: plan.planPeriod,
        language: config.language,
        sourceUrl: plan.detailUrl,
        lastSyncedAt: now,
      })
      .onConflictDoUpdate({
        target: programs.code,
        set: {
          facultyName: config.facultyName,
          programName: config.programName,
          planPeriod: plan.planPeriod,
          language: config.language,
          sourceUrl: plan.detailUrl,
          lastSyncedAt: now,
        },
      })
      .returning();

    // Replace program_courses for this program
    await db
      .delete(programCourses)
      .where(eq(programCourses.programId, programRow.id));

    if (detail.items.length > 0) {
      await db.insert(programCourses).values(
        detail.items.map((item) => ({
          programId: programRow.id,
          courseCode: item.courseCode,
          courseTitle: item.courseTitle,
          semester: item.semester,
          sortOrder: item.sortOrder,
          isElective: item.isElective,
          electiveGroupCode: item.electiveGroupCode,
          electiveGroupName: item.electiveGroupName,
          electiveGroupUrl: item.electiveGroupUrl,
          credits: item.credits,
          ects: item.ects,
        }))
      );
    }

    // Replace elective_group_courses for this program
    await db
      .delete(electiveGroupCourses)
      .where(eq(electiveGroupCourses.programId, programRow.id));

    const programGroupCodes = new Set(
      detail.items
        .filter((i) => i.isElective && i.electiveGroupCode)
        .map((i) => i.electiveGroupCode!)
    );

    const electiveInsertRows: (typeof electiveGroupCourses.$inferInsert)[] = [];
    for (const gCode of programGroupCodes) {
      const list = electivesByGroup.get(gCode) ?? [];
      for (const ec of list) {
        electiveInsertRows.push({
          programId: programRow.id,
          electiveGroupCode: gCode,
          courseCode: ec.courseCode,
          courseTitle: ec.courseTitle,
          credits: ec.credits,
          ects: ec.ects,
        });
      }
    }

    for (let i = 0; i < electiveInsertRows.length; i += BATCH_SIZE) {
      await db
        .insert(electiveGroupCourses)
        .values(electiveInsertRows.slice(i, i + BATCH_SIZE));
    }

    syncedPrograms.push({
      id: programRow.id,
      code: programRow.code,
      planPeriod: programRow.planPeriod,
      compulsoryCount: detail.items.filter((i) => !i.isElective).length,
      electiveSlotsCount: detail.items.filter((i) => i.isElective).length,
      electivePoolCoursesCount: electiveInsertRows.length,
    });
  }

  return {
    syncedPrograms,
    syncedBranchesCount: branchesToFetch.length,
    syncedCoursesCount: courseValues.length,
  };
}
