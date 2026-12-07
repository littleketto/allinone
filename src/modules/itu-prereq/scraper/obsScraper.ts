import * as cheerio from "cheerio";
import {
  baseCourseCode,
  extractBranchCode,
  normalizeCourseCode,
  parsePrerequisiteText,
} from "../parser/prereqParser";
import type { PrereqAstNode } from "@/core/db/schema";

const OBS_BASE = "https://obs.itu.edu.tr";

export interface ProgramSeedConfig {
  facultyId: string;
  facultyName: string;
  planType: string;
  programCode: string;
  programName: string;
  language: string;
}

export const PILOT_KKTC_CEN: ProgramSeedConfig = {
  facultyId: "30",
  facultyName: "İTÜ-KKTC Eğitim-Araştırma Yerleşkeleri",
  planType: "lisans",
  programCode: "CEN_LS",
  programName: "Bilgisayar Mühendisliği (KKTC)",
  language: "%100 İngilizce",
};

export interface DiscoveredPlan {
  planId: string;
  code: string; // e.g. "CEN_LS_1635"
  planPeriod: string;
  detailUrl: string;
}

export interface ScrapedCurriculumCourse {
  semester: number;
  sortOrder: number;
  isElective: boolean;
  courseCode: string | null;
  courseTitle: string;
  credits: number | null;
  ects: number | null;
  electiveGroupCode: string | null;
  electiveGroupName: string | null;
  electiveGroupUrl: string | null;
}

export interface ScrapedElectiveItem {
  courseCode: string;
  courseTitle: string;
  credits: number | null;
  ects: number | null;
}

export interface ScrapedPrereqEntry {
  code: string;
  title: string;
  branchCode: string;
  rawPrereqText: string;
  prereqAst: PrereqAstNode | null;
}

async function fetchObsHtml(url: string): Promise<string> {
  const fullUrl = url.startsWith("http") ? url : `${OBS_BASE}${url}`;
  const res = await fetch(fullUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AllInOne/1.0",
      "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
    },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`İTÜ ÖBS isteği başarısız (${res.status}): ${fullUrl}`);
  }
  return res.text();
}

function parseNumber(val: string): number | null {
  const cleaned = val.replace(",", ".").trim();
  const match = cleaned.match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

export interface DiscoveredFaculty {
  id: string;
  name: string;
}

/**
 * Discovers all faculties/institutes listed on obs.itu.edu.tr/public/DersPlan/.
 */
export async function discoverAllFaculties(): Promise<DiscoveredFaculty[]> {
  const html = await fetchObsHtml(`${OBS_BASE}/public/DersPlan/`);
  const $ = cheerio.load(html);
  const faculties: DiscoveredFaculty[] = [];

  $("#akademikBirimId option").each((_, el) => {
    const id = $(el).attr("value")?.trim();
    const name = $(el).text().replace(/\s+/g, " ").trim();
    if (id && name) {
      faculties.push({ id, name });
    }
  });

  return faculties;
}

/**
 * Discovers all programs for a given faculty across the specified plan types.
 */
export async function discoverFacultyPrograms(
  faculty: DiscoveredFaculty,
  planTypes: string[] = ["lisans", "on-lisans", "uolp"]
): Promise<ProgramSeedConfig[]> {
  const results: ProgramSeedConfig[] = [];
  const seen = new Set<string>();

  for (const planType of planTypes) {
    try {
      const url = `${OBS_BASE}/public/DersPlan/GetAkademikProgramByBirimIdAndPlanTipi?birimId=${encodeURIComponent(
        faculty.id
      )}&planTipiKodu=${encodeURIComponent(planType)}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AllInOne/1.0",
          "X-Requested-With": "XMLHttpRequest",
        },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const items = (await res.json()) as {
        programKodu: string;
        programAdi: string;
      }[];
      if (!Array.isArray(items)) continue;

      for (const item of items) {
        if (!item.programKodu || seen.has(`${planType}:${item.programKodu}`)) {
          continue;
        }
        seen.add(`${planType}:${item.programKodu}`);
        const name = (item.programAdi || item.programKodu)
          .replace(/\s+/g, " ")
          .trim();
        const isEnglish = /\(İngilizce\)|%100\s*İngilizce/i.test(name);
        results.push({
          facultyId: faculty.id,
          facultyName: faculty.name,
          planType,
          programCode: item.programKodu,
          programName: name,
          language: isEnglish ? "%100 İngilizce" : "%30 İngilizce / Türkçe",
        });
      }
    } catch {
      // Ignore individual plan type errors
    }
  }

  return results;
}

/**
 * Fetches all available curriculum periods for a given faculty + planType + programCode.
 */
export async function discoverProgramPlans(
  config: ProgramSeedConfig
): Promise<DiscoveredPlan[]> {
  const url = `${OBS_BASE}/public/DersPlan/DersPlanlariList?FakulteId=${encodeURIComponent(
    config.facultyId
  )}&PlanTipiKodu=${encodeURIComponent(
    config.planType
  )}&programKodu=${encodeURIComponent(config.programCode)}`;

  const html = await fetchObsHtml(url);
  const $ = cheerio.load(html);
  const plans: DiscoveredPlan[] = [];
  const seen = new Set<string>();

  $('a[href*="DersPlanDetay"]').each((_, el) => {
    const href = $(el).attr("href") || "";
    const idMatch = href.match(/DersPlanDetay\/(\d+)/);
    if (!idMatch) return;
    const planId = idMatch[1];
    if (seen.has(planId)) return;
    seen.add(planId);

    const rowText = $(el)
      .closest("tr")
      .text()
      .replace(/\s+/g, " ")
      .trim();
    const cleanedRow = rowText
      .replace(/^Detay\s*/i, "")
      .replace(/Ders Planı.*$/i, "")
      .trim();
    const periodMatch = cleanedRow.match(/(\d{4}\s*-\s*\d{4}.*)$/);
    const periodLabel = periodMatch
      ? periodMatch[1].replace(/\s*\/\s*/g, " / ").trim()
      : cleanedRow || `Plan #${planId}`;

    plans.push({
      planId,
      code: `${config.programCode}_${planId}`,
      planPeriod: periodLabel,
      detailUrl: href.startsWith("http") ? href : `${OBS_BASE}${href}`,
    });
  });

  return plans;
}

/**
 * Parses a single DersPlanDetay HTML page into semester-ordered compulsory courses and elective pool slots.
 */
export async function scrapePlanDetail(detailUrl: string): Promise<{
  planHeading: string;
  items: ScrapedCurriculumCourse[];
}> {
  const html = await fetchObsHtml(detailUrl);
  const $ = cheerio.load(html);

  const planHeading =
    $("h1, h3, .page-title, .card-title")
      .first()
      .text()
      .replace(/\s+/g, " ")
      .trim() || "";

  const items: ScrapedCurriculumCourse[] = [];

  $("table.datalist").each((tableIdx, tableEl) => {
    const $table = $(tableEl);
    // Find semester number from heading inside or immediately before the table
    const headerText =
      $table.find("h2, h3, h4").first().text() ||
      $table.prevAll("h2, h3, h4").first().text() ||
      "";
    const semMatch = headerText.match(/(\d+)\s*\./);
    const semester = semMatch ? Number(semMatch[1]) : tableIdx + 1;
    if (semester < 1 || semester > 10) return;

    let sortOrder = 0;

    $table.find("tbody tr").each((_, trEl) => {
      const tds = $(trEl).find("td");
      if (tds.length < 5) return;

      const col0 = $(tds[0]);
      const col1 = $(tds[1]);
      const zs = $(tds[3]).text().trim().toUpperCase();
      const credits = parseNumber($(tds[4]).text());
      const ects = tds.length > 5 ? parseNumber($(tds[5]).text()) : null;
      const courseType = tds.length > 9 ? $(tds[9]).text().trim() : "";

      const electiveLink = col0.find('a[href*="_DersGrupSearch"]').attr("href");
      const isElective = zs === "S" || Boolean(electiveLink);

      if (isElective) {
        const groupName = col1.text().replace(/\s+/g, " ").trim();
        const grupIdMatch = electiveLink?.match(/grupId=(\d+)/);
        const groupCode = grupIdMatch
          ? `GRUP_${grupIdMatch[1]}`
          : `${courseType || "SEC"}_${semester}_${sortOrder}`;

        items.push({
          semester,
          sortOrder: sortOrder++,
          isElective: true,
          courseCode: null,
          courseTitle: groupName || `${semester}. Yarıyıl Seçmeli (${courseType})`,
          credits,
          ects,
          electiveGroupCode: groupCode,
          electiveGroupName: groupName || courseType || "Seçmeli Ders",
          electiveGroupUrl: electiveLink
            ? electiveLink.startsWith("http")
              ? electiveLink
              : `${OBS_BASE}${electiveLink}`
            : null,
        });
      } else {
        // Compulsory course: col0 may have one or multiple <a> links (e.g. alternative course codes)
        const links = col0.find("a");
        const rawCode =
          links.length > 0
            ? $(links[0]).text().trim()
            : col0.text().split("\n")[0].trim();
        const courseCode = normalizeCourseCode(rawCode);
        if (!courseCode) return;

        const courseTitle = col1
          .text()
          .replace(/\s+/g, " ")
          .trim();

        items.push({
          semester,
          sortOrder: sortOrder++,
          isElective: false,
          courseCode,
          courseTitle: courseTitle || courseCode,
          credits,
          ects,
          electiveGroupCode: null,
          electiveGroupName: null,
          electiveGroupUrl: null,
        });
      }
    });
  });

  return { planHeading, items };
}

/**
 * Scrapes the list of courses inside an elective pool (_DersGrupSearch).
 */
export async function scrapeElectiveGroup(
  groupUrl: string
): Promise<ScrapedElectiveItem[]> {
  const html = await fetchObsHtml(groupUrl);
  const $ = cheerio.load(html);
  const courses: ScrapedElectiveItem[] = [];
  const seen = new Set<string>();

  $("table.datalist tbody tr").each((_, trEl) => {
    const tds = $(trEl).find("td");
    if (tds.length < 3) return;

    const cellHtml = $(tds[0]).html() || "";
    const parts = cellHtml
      .split(/<br\s*\/?>/i)
      .map((p) => cheerio.load(p).text().replace(/\s+/g, " ").trim())
      .filter(Boolean);

    if (parts.length === 0) return;
    const courseCode = normalizeCourseCode(parts[0]);
    if (!courseCode || seen.has(courseCode)) return;
    seen.add(courseCode);

    const courseTitle = parts.slice(1).join(" - ") || courseCode;
    const credits = parseNumber($(tds[2]).text());
    const ects = tds.length > 3 ? parseNumber($(tds[3]).text()) : null;

    courses.push({
      courseCode,
      courseTitle,
      credits,
      ects,
    });
  });

  return courses;
}

/**
 * Fetches the branchCode -> numeric DersBransKoduId mapping from DersOnsartList.
 */
export async function fetchBranchIdMap(): Promise<Map<string, string>> {
  const html = await fetchObsHtml(
    `${OBS_BASE}/public/GenelTanimlamalar/DersOnsartList`
  );
  const $ = cheerio.load(html);
  const map = new Map<string, string>();

  $("#DersBransKoduId option").each((_, el) => {
    const id = $(el).attr("value")?.trim();
    const code = $(el).text().trim().toUpperCase();
    if (id && code) {
      map.set(code, id);
    }
  });

  return map;
}

/**
 * Fetches all prerequisite rows for a given numeric branch ID.
 */
export async function scrapeBranchPrerequisites(
  branchCode: string,
  branchId: string
): Promise<ScrapedPrereqEntry[]> {
  const html = await fetchObsHtml(
    `${OBS_BASE}/public/GenelTanimlamalar/OnsartAra?DersBransKoduId=${encodeURIComponent(
      branchId
    )}`
  );
  const $ = cheerio.load(html);
  const entries: ScrapedPrereqEntry[] = [];

  $("table tbody tr").each((_, trEl) => {
    const tds = $(trEl).find("td");
    if (tds.length < 3) return;

    const codeLinks = $(tds[0])
      .find("a")
      .map((_, a) => normalizeCourseCode($(a).text()))
      .get()
      .filter(Boolean);

    const codes =
      codeLinks.length > 0
        ? codeLinks
        : $(tds[0])
            .text()
            .split(/\n/)
            .map((s) => normalizeCourseCode(s))
            .filter(Boolean);

    if (codes.length === 0) return;

    const title = $(tds[1])
      .text()
      .replace(/\s+/g, " ")
      .trim();
    const rawPrereq = $(tds[2])
      .text()
      .replace(/\s+/g, " ")
      .trim();
    const extraCondition =
      tds.length > 3
        ? $(tds[3])
            .text()
            .replace(/\s+/g, " ")
            .trim()
        : "";

    const combinedRaw = [rawPrereq, extraCondition]
      .filter((s) => s && !/^yok$/i.test(s) && s !== "-")
      .join(" | ");

    const ast = parsePrerequisiteText(rawPrereq, extraCondition);

    for (const code of codes) {
      entries.push({
        code,
        title: title || code,
        branchCode: extractBranchCode(code) || branchCode,
        rawPrereqText: combinedRaw,
        prereqAst: ast,
      });
    }
  });

  return entries;
}

export interface EquivalencyPair {
  courseCode: string;
  equivalentCode: string;
}

function extractLeadingCourseCode(text: string): string | null {
  const cleaned = text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const match = cleaned.match(
    /^([A-ZÇĞİÖŞÜ]{2,6}\s+\d{3,4})([ELAB]{1,2}(?=$|\s))?/
  );
  if (!match) return null;
  return baseCourseCode(`${match[1]}${match[2] ?? ""}`);
}

/**
 * Scrapes all course equivalencies (e.g. CEN 212 <-> BLG 212) for a given OBS PlanId.
 */
export async function scrapePlanEquivalencies(
  planId: string
): Promise<EquivalencyPair[]> {
  const branchesRes = await fetch(
    `${OBS_BASE}/public/GenelTanimlamalar/GetDersBransKodlariByPlanId?planId=${encodeURIComponent(
      planId
    )}`,
    {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AllInOne/1.0",
        "X-Requested-With": "XMLHttpRequest",
      },
      cache: "no-store",
    }
  );
  if (!branchesRes.ok) return [];

  const branches = (await branchesRes.json()) as {
    objectId?: number;
    dersBransKodu?: string;
  }[];
  if (!Array.isArray(branches) || branches.length === 0) return [];

  const pairs: EquivalencyPair[] = [];

  for (const b of branches) {
    if (!b.objectId) continue;
    try {
      const html = await fetchObsHtml(
        `${OBS_BASE}/public/GenelTanimlamalar/DersDenklikAra?PlanId=${encodeURIComponent(
          planId
        )}&DersBransKoduId=${encodeURIComponent(String(b.objectId))}`
      );
      const $ = cheerio.load(html);

      $("table tbody tr").each((_, trEl) => {
        const tds = $(trEl).find("td");
        if (tds.length < 2) return;

        const planCourse = extractLeadingCourseCode($(tds[0]).text());
        if (!planCourse) return;

        const equivHtml = $(tds[1]).html() || "";
        const equivLines = equivHtml
          .split(/<br\s*\/?>/i)
          .map((line) => cheerio.load(line).text())
          .map((line) => extractLeadingCourseCode(line))
          .filter((c): c is string => Boolean(c));

        for (const eqCode of equivLines) {
          if (eqCode !== planCourse) {
            pairs.push({ courseCode: planCourse, equivalentCode: eqCode });
            pairs.push({ courseCode: eqCode, equivalentCode: planCourse });
          }
        }
      });
    } catch {
      // Ignore individual branch errors
    }
  }

  return pairs;
}

/**
 * Small concurrency helper to avoid hammering ITU OBS servers.
 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await fn(items[current]);
    }
  });

  await Promise.all(workers);
  return results;
}
