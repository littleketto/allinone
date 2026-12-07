import { eq } from "drizzle-orm";
import {
  courseEquivalencies,
  courses,
  db,
  electiveGroupCourses,
  programCourses,
  programs,
} from "@/core/db";
import {
  discoverAllFaculties,
  discoverFacultyPrograms,
  discoverProgramPlans,
  fetchBranchIdMap,
  mapWithConcurrency,
  PILOT_KKTC_CEN,
  scrapeBranchPrerequisites,
  scrapeElectiveGroup,
  scrapePlanDetail,
  scrapePlanEquivalencies,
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

export interface BulkSyncResult {
  totalFaculties: number;
  totalPrograms: number;
  totalCurriculumPlans: number;
  totalBranchesSynced: number;
  totalCoursesSynced: number;
  failedPlans: string[];
}

const COMPUTER_ENG_CODES = new Set(["CEN_LS", "BLG_LS", "BLGE_LS"]);

/**
 * Applies known ITU curriculum overrides (e.g., legacy 2-credit MT electives in CE / KKTC CE are now 3 credits).
 */
function normalizeProgramItemCredits(
  programCode: string,
  item: {
    isElective: boolean;
    courseTitle: string;
    electiveGroupName: string | null;
    credits: number | null;
  }
): number | null {
  if (
    COMPUTER_ENG_CODES.has(programCode) &&
    item.isElective &&
    item.credits === 2 &&
    /\(MT\)|\bMT\b/i.test(`${item.courseTitle} ${item.electiveGroupName ?? ""}`)
  ) {
    return 3;
  }
  return item.credits;
}

async function upsertCoursesBatch(
  courseValues: {
    code: string;
    title: string;
    credits: number | null;
    ects: number | null;
    branchCode: string;
    rawPrereqText: string;
    prereqAst: typeof courses.$inferInsert.prereqAst;
  }[],
  now: Date
) {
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
            prereqAst: c.prereqAst,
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
              prereqAst: c.prereqAst,
              updatedAt: now,
            },
          })
      )
    );
  }
}

/**
 * Fetches ALL prerequisite branches from ITU OBS once and upserts every course & AST into PostgreSQL.
 */
export async function syncAllPrerequisitesFromObs(
  onProgress?: (msg: string) => void
): Promise<{ branchesCount: number; coursesCount: number }> {
  const branchIdMap = await fetchBranchIdMap();
  const entries = Array.from(branchIdMap.entries());
  onProgress?.(`Toplam ${entries.length} branş için ön şartlar çekiliyor...`);

  let completed = 0;
  const allLists = await mapWithConcurrency(entries, 6, async ([code, id]) => {
    try {
      const res = await scrapeBranchPrerequisites(code, id);
      completed++;
      if (completed % 25 === 0 || completed === entries.length) {
        onProgress?.(`Ön şart branşları: ${completed}/${entries.length}`);
      }
      return res;
    } catch {
      completed++;
      return [];
    }
  });

  const merged = new Map<
    string,
    {
      code: string;
      title: string;
      credits: number | null;
      ects: number | null;
      branchCode: string;
      rawPrereqText: string;
      prereqAst: typeof courses.$inferInsert.prereqAst;
    }
  >();

  for (const list of allLists) {
    for (const entry of list) {
      merged.set(entry.code, {
        code: entry.code,
        title: entry.title,
        credits: null,
        ects: null,
        branchCode: entry.branchCode,
        rawPrereqText: entry.rawPrereqText,
        prereqAst: entry.prereqAst,
      });
    }
  }

  const values = Array.from(merged.values());
  onProgress?.(`${values.length} ders ön şartı veritabanına yazılıyor...`);
  await upsertCoursesBatch(values, new Date());

  return { branchesCount: entries.length, coursesCount: values.length };
}

/**
 * Scrapes course equivalencies across all synced curriculum plans and stores them in PostgreSQL.
 */
export async function syncAllEquivalenciesFromObs(
  planIds?: string[],
  onProgress?: (msg: string) => void
): Promise<{ pairsCount: number }> {
  let targetPlanIds = planIds;
  if (!targetPlanIds) {
    const progRows = await db.select({ sourceUrl: programs.sourceUrl }).from(programs);
    const ids = new Set<string>();
    for (const p of progRows) {
      const m = p.sourceUrl.match(/DersPlanDetay\/(\d+)/);
      if (m) ids.add(m[1]);
    }
    targetPlanIds = Array.from(ids);
  }

  onProgress?.(
    `${targetPlanIds.length} müfredat planı için ders denklikleri çekiliyor...`
  );

  let done = 0;
  const allPairsLists = await mapWithConcurrency(
    targetPlanIds,
    6,
    async (planId) => {
      const pairs = await scrapePlanEquivalencies(planId);
      done++;
      if (done % 50 === 0 || done === targetPlanIds!.length) {
        onProgress?.(`Denklik taraması: ${done}/${targetPlanIds!.length}`);
      }
      return pairs;
    }
  );

  const uniqueMap = new Map<string, { courseCode: string; equivalentCode: string }>();
  for (const list of allPairsLists) {
    for (const p of list) {
      uniqueMap.set(`${p.courseCode}=>${p.equivalentCode}`, p);
    }
  }

  const values = Array.from(uniqueMap.values());
  const BATCH = 500;
  for (let i = 0; i < values.length; i += BATCH) {
    await db
      .insert(courseEquivalencies)
      .values(values.slice(i, i + BATCH))
      .onConflictDoNothing();
  }

  onProgress?.(`${values.length} ders denkliği veritabanına kaydedildi.`);
  return { pairsCount: values.length };
}

/**
 * Scrapes all curriculum periods for a single ITU program config (including elective pools).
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

  const planDetails = await mapWithConcurrency(
    discoveredPlans,
    3,
    async (plan) => {
      const detail = await scrapePlanDetail(plan.detailUrl);
      return { plan, detail };
    }
  );

  // Collect unique elective group URLs and scrape their course lists
  const electiveUrlMap = new Map<string, string>();
  for (const { detail } of planDetails) {
    for (const item of detail.items) {
      if (item.isElective && item.electiveGroupCode && item.electiveGroupUrl) {
        electiveUrlMap.set(item.electiveGroupCode, item.electiveGroupUrl);
      }
    }
  }

  const electiveResults = await mapWithConcurrency(
    Array.from(electiveUrlMap.entries()),
    4,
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

  // Collect all branch codes referenced in compulsory courses & elective pools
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

  const branchIdMap = await fetchBranchIdMap();
  const branchesToFetch = Array.from(branchCodes)
    .map((code) => ({ code, id: branchIdMap.get(code) }))
    .filter((b): b is { code: string; id: string } => Boolean(b.id));

  const prereqLists = await mapWithConcurrency(
    branchesToFetch,
    4,
    async ({ code, id }) => {
      try {
        return await scrapeBranchPrerequisites(code, id);
      } catch {
        return [];
      }
    }
  );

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
      prereqAst: typeof courses.$inferInsert.prereqAst;
    }
  >();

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

  const courseValues = Array.from(courseUpsertMap.values());
  await upsertCoursesBatch(courseValues, now);

  const syncedPrograms: SyncResult["syncedPrograms"] = [];
  const BATCH_SIZE = 100;

  for (const { plan, detail } of planDetails) {
    const [programRow] = await db
      .insert(programs)
      .values({
        code: plan.code,
        facultyId: config.facultyId,
        facultyName: config.facultyName,
        planType: config.planType,
        programCode: config.programCode,
        programName: config.programName,
        planPeriod: plan.planPeriod,
        language: config.language,
        sourceUrl: plan.detailUrl,
        lastSyncedAt: now,
      })
      .onConflictDoUpdate({
        target: programs.code,
        set: {
          facultyId: config.facultyId,
          facultyName: config.facultyName,
          planType: config.planType,
          programCode: config.programCode,
          programName: config.programName,
          planPeriod: plan.planPeriod,
          language: config.language,
          sourceUrl: plan.detailUrl,
          lastSyncedAt: now,
        },
      })
      .returning();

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
          credits: normalizeProgramItemCredits(config.programCode, item),
          ects: item.ects,
        }))
      );
    }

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

/**
 * Bulk-syncs ALL ITU faculties, ALL programs (lisans, on-lisans, uolp), ALL historical & current curriculum years,
 * and ALL 126 prerequisite branches into PostgreSQL.
 * Elective pool courses are lazy-cached on demand when clicked (or refreshed per-program), keeping bulk sync fast.
 */
export async function syncAllItuProgramsFromObs(
  onProgress?: (msg: string) => void
): Promise<BulkSyncResult> {
  // 1. Sync all 126 prerequisite branches once
  const prereqStats = await syncAllPrerequisitesFromObs(onProgress);

  // 2. Discover all faculties
  const faculties = await discoverAllFaculties();
  onProgress?.(`${faculties.length} fakülte/birim bulundu. Programlar taranıyor...`);

  // 3. Discover all programs across all faculties
  const programLists = await mapWithConcurrency(faculties, 6, (fac) =>
    discoverFacultyPrograms(fac, ["lisans", "on-lisans", "uolp"])
  );
  const allPrograms = programLists.flat();
  onProgress?.(
    `Toplam ${allPrograms.length} program bulundu. Tüm müfredat yılları keşfediliyor...`
  );

  // 4. Discover every curriculum year/plan for every program
  const planTasks: {
    config: ProgramSeedConfig;
    plan: Awaited<ReturnType<typeof discoverProgramPlans>>[number];
  }[] = [];

  let discoveredCount = 0;
  const planDiscoveryResults = await mapWithConcurrency(
    allPrograms,
    6,
    async (config) => {
      try {
        const plans = await discoverProgramPlans(config);
        discoveredCount++;
        if (discoveredCount % 25 === 0 || discoveredCount === allPrograms.length) {
          onProgress?.(
            `Program müfredat keşfi: ${discoveredCount}/${allPrograms.length}`
          );
        }
        return plans.map((plan) => ({ config, plan }));
      } catch {
        discoveredCount++;
        return [];
      }
    }
  );

  for (const list of planDiscoveryResults) {
    planTasks.push(...list);
  }

  onProgress?.(
    `Toplam ${planTasks.length} müfredat planı (tüm yıllar) çekiliyor ve PostgreSQL'e yazılıyor...`
  );

  // 5. Scrape and persist every curriculum plan
  const now = new Date();
  let completedPlans = 0;
  let savedPlans = 0;
  const failedPlans: string[] = [];

  await mapWithConcurrency(planTasks, 6, async ({ config, plan }) => {
    try {
      const detail = await scrapePlanDetail(plan.detailUrl);
      if (detail.items.length === 0) {
        completedPlans++;
        return;
      }

      const [programRow] = await db
        .insert(programs)
        .values({
          code: plan.code,
          facultyId: config.facultyId,
          facultyName: config.facultyName,
          planType: config.planType,
          programCode: config.programCode,
          programName: config.programName,
          planPeriod: plan.planPeriod,
          language: config.language,
          sourceUrl: plan.detailUrl,
          lastSyncedAt: now,
        })
        .onConflictDoUpdate({
          target: programs.code,
          set: {
            facultyId: config.facultyId,
            facultyName: config.facultyName,
            planType: config.planType,
            programCode: config.programCode,
            programName: config.programName,
            planPeriod: plan.planPeriod,
            language: config.language,
            sourceUrl: plan.detailUrl,
            lastSyncedAt: now,
          },
        })
        .returning();

      await db
        .delete(programCourses)
        .where(eq(programCourses.programId, programRow.id));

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
          credits: normalizeProgramItemCredits(config.programCode, item),
          ects: item.ects,
        }))
      );

      savedPlans++;
    } catch (err) {
      failedPlans.push(
        `${plan.code}: ${err instanceof Error ? err.message : "unknown"}`
      );
    } finally {
      completedPlans++;
      if (completedPlans % 25 === 0 || completedPlans === planTasks.length) {
        onProgress?.(
          `Müfredat planları: ${completedPlans}/${planTasks.length} (kaydedilen: ${savedPlans})`
        );
      }
    }
  });

  // 6. Sync course equivalencies across all discovered plans
  const planIds = Array.from(new Set(planTasks.map((t) => t.plan.planId)));
  await syncAllEquivalenciesFromObs(planIds, onProgress);

  return {
    totalFaculties: faculties.length,
    totalPrograms: allPrograms.length,
    totalCurriculumPlans: savedPlans,
    totalBranchesSynced: prereqStats.branchesCount,
    totalCoursesSynced: prereqStats.coursesCount,
    failedPlans,
  };
}
