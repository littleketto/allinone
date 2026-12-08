import type {
  AcademicStanding,
  CourseGradeEntry,
  CurriculumCourseItem,
  CustomCourseEntry,
  GradeMeta,
  LetterGrade,
  NormalTermId,
  OverallGpaSummary,
  RequiredGpaResult,
  TermDefinition,
  TermGpaSummary,
  TermId,
} from "../types";

export const CHRONOLOGICAL_TERMS: TermDefinition[] = [
  { id: "sem-1", label: "1. Yarıyıl", shortLabel: "1. Yarıyıl", isExtra: false, semesterNumber: 1 },
  { id: "sem-2", label: "2. Yarıyıl", shortLabel: "2. Yarıyıl", isExtra: false, semesterNumber: 2 },
  { id: "sem-3", label: "3. Yarıyıl", shortLabel: "3. Yarıyıl", isExtra: false, semesterNumber: 3 },
  { id: "sem-4", label: "4. Yarıyıl", shortLabel: "4. Yarıyıl", isExtra: false, semesterNumber: 4 },
  { id: "sem-5", label: "5. Yarıyıl", shortLabel: "5. Yarıyıl", isExtra: false, semesterNumber: 5 },
  { id: "sem-6", label: "6. Yarıyıl", shortLabel: "6. Yarıyıl", isExtra: false, semesterNumber: 6 },
  { id: "sem-7", label: "7. Yarıyıl", shortLabel: "7. Yarıyıl", isExtra: false, semesterNumber: 7 },
  { id: "sem-8", label: "8. Yarıyıl", shortLabel: "8. Yarıyıl", isExtra: false, semesterNumber: 8 },
  { id: "extra", label: "Ek Alınan Dersler", shortLabel: "Ek Dersler", isExtra: true },
];

export const ALL_TERM_IDS: TermId[] = CHRONOLOGICAL_TERMS.map((t) => t.id);

export const ITU_GRADE_LIST: GradeMeta[] = [
  { grade: "AA", points: 4.0, category: "passed", countsAsPassed: true, label: "AA (4.00)" },
  { grade: "BA+", points: 3.75, category: "passed", countsAsPassed: true, label: "BA+ (3.75)" },
  { grade: "BA", points: 3.5, category: "passed", countsAsPassed: true, label: "BA (3.50)" },
  { grade: "BB+", points: 3.25, category: "passed", countsAsPassed: true, label: "BB+ (3.25)" },
  { grade: "BB", points: 3.0, category: "passed", countsAsPassed: true, label: "BB (3.00)" },
  { grade: "CB+", points: 2.75, category: "passed", countsAsPassed: true, label: "CB+ (2.75)" },
  { grade: "CB", points: 2.5, category: "passed", countsAsPassed: true, label: "CB (2.50)" },
  { grade: "CC+", points: 2.25, category: "passed", countsAsPassed: true, label: "CC+ (2.25)" },
  { grade: "CC", points: 2.0, category: "passed", countsAsPassed: true, label: "CC (2.00)" },
  { grade: "DC+", points: 1.75, category: "passed", countsAsPassed: true, label: "DC+ (1.75)" },
  { grade: "DC", points: 1.5, category: "passed", countsAsPassed: true, label: "DC (1.50)" },
  { grade: "DD+", points: 1.25, category: "passed", countsAsPassed: true, label: "DD+ (1.25)" },
  { grade: "DD", points: 1.0, category: "passed", countsAsPassed: true, label: "DD (1.00)" },
  { grade: "FF", points: 0.0, category: "failed", countsAsPassed: false, label: "FF (0.00)" },
  { grade: "VF", points: 0.0, category: "failed", countsAsPassed: false, label: "VF (0.00)" },
  { grade: "BL", points: null, category: "non-gpa", countsAsPassed: true, label: "BL (Başarılı)" },
  { grade: "M", points: null, category: "non-gpa", countsAsPassed: true, label: "M (Muaf)" },
  { grade: "BZ", points: null, category: "non-gpa", countsAsPassed: false, label: "BZ (Başarısız)" },
];

export const ITU_GRADE_MAP: Record<LetterGrade, GradeMeta> = Object.fromEntries(
  ITU_GRADE_LIST.map((item) => [item.grade, item])
) as Record<LetterGrade, GradeMeta>;

export function semesterNumberToTermId(semester: number): NormalTermId {
  const clamped = Math.min(8, Math.max(1, Math.round(semester)));
  return `sem-${clamped}` as NormalTermId;
}

export function isValidLetterGrade(value: unknown): value is LetterGrade {
  return typeof value === "string" && value in ITU_GRADE_MAP;
}

/**
 * İTÜ Lisans Yönetmeliği AGNO dilimleri ve kredi sınırı bilgisi.
 * Not: İTÜ'de koşullu geçer uygulaması yoktur; 2.25 altı AGNO gözetim / kredi kısıtına girer.
 */
export function getAcademicStanding(gpa: number | null): AcademicStanding {
  if (gpa === null) {
    return {
      level: "none",
      label: "Henüz Not Girilmedi",
      creditLimitText: "—",
      description: "AGNO ve kredi sınırını görmek için derslerine harf notu seç.",
    };
  }

  if (gpa >= 3.5) {
    return {
      level: "high-honor",
      label: "Yüksek Onur",
      creditLimitText: "26+ kredi hakkı",
      description: "AGNO 3.50 ve üzeri: Yüksek Onur dilimindesin.",
    };
  }

  if (gpa >= 3.0) {
    return {
      level: "honor",
      label: "Onur",
      creditLimitText: "26+ kredi hakkı",
      description: "AGNO 3.00–3.49: Onur dilimindesin, 26 ve üzeri kredi alabilirsin.",
    };
  }

  if (gpa >= 2.25) {
    return {
      level: "good",
      label: "Başarılı",
      creditLimitText: "25 krediye kadar",
      description: "AGNO 2.25–2.99: Normal statüde 25 krediye kadar ders alabilirsin.",
    };
  }

  if (gpa >= 2.0) {
    return {
      level: "probation-credit",
      label: "Gözetim / Kredi Kısıtı",
      creditLimitText: "Kredi sınırı düşer (< 2.25)",
      description:
        "AGNO 2.25 altında: Gözetim / kredi kısıtı uygulanır, 25 kredi hakkı kullanılamaz.",
    };
  }

  return {
    level: "probation",
    label: "Gözetim Listesi",
    creditLimitText: "Kısıtlı kredi (18–22 kr)",
    description:
      "AGNO 2.00 altında: Gözetim listesindesin; kredi sınırın düşer ve mezuniyet için en az 2.00 AGNO gerekir.",
  };
}

interface TermAccumulator {
  qualityPoints: number;
  gpaCredits: number;
  simQualityPoints: number;
  simGpaCredits: number;
  totalCurriculumCredits: number;
  gradedCourseCount: number;
  simulatedCourseCount: number;
}

function createEmptyTermAccumulator(): TermAccumulator {
  return {
    qualityPoints: 0,
    gpaCredits: 0,
    simQualityPoints: 0,
    simGpaCredits: 0,
    totalCurriculumCredits: 0,
    gradedCourseCount: 0,
    simulatedCourseCount: 0,
  };
}

function sanitizeCredits(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

export function calculateGpaSummary(
  courses: CurriculumCourseItem[],
  entries: Record<string, CourseGradeEntry>,
  customCourses: CustomCourseEntry[] = []
): OverallGpaSummary {
  const termAccs = Object.fromEntries(
    ALL_TERM_IDS.map((id) => [id, createEmptyTermAccumulator()])
  ) as Record<TermId, TermAccumulator>;

  let totalQualityPoints = 0;
  let totalGpaCredits = 0;
  let simulatedQualityPoints = 0;
  let simulatedGpaCredits = 0;

  let completedCredits = 0;
  let totalCurriculumCredits = 0;
  let passedCount = 0;
  let failedCount = 0;
  let gradedCount = 0;
  let simulatedCourseCount = 0;

  const gradeDistribution: Partial<Record<LetterGrade, number>> = {};

  const processCourse = (
    termId: TermId,
    credits: number,
    grade: LetterGrade | null,
    simulatedGrade: LetterGrade | null,
    isCurriculumCourse: boolean
  ) => {
    const acc = termAccs[termId] ?? termAccs["extra"];

    if (isCurriculumCourse) {
      totalCurriculumCredits += credits;
      acc.totalCurriculumCredits += credits;
    }

    const gradeMeta = grade && isValidLetterGrade(grade) ? ITU_GRADE_MAP[grade] : null;
    const simMeta =
      simulatedGrade && isValidLetterGrade(simulatedGrade)
        ? ITU_GRADE_MAP[simulatedGrade]
        : null;

    if (gradeMeta) {
      gradedCount += 1;
      acc.gradedCourseCount += 1;
      gradeDistribution[gradeMeta.grade] = (gradeDistribution[gradeMeta.grade] ?? 0) + 1;

      if (gradeMeta.countsAsPassed) {
        passedCount += 1;
        completedCredits += credits;
      } else if (gradeMeta.category === "failed") {
        failedCount += 1;
      }

      if (gradeMeta.points !== null && credits > 0) {
        const qp = credits * gradeMeta.points;
        totalQualityPoints += qp;
        totalGpaCredits += credits;
        acc.qualityPoints += qp;
        acc.gpaCredits += credits;
      }
    }

    // For simulation: if simulatedGrade is set, it replaces the original grade (İTÜ retake rule).
    // Otherwise fall back to the original grade.
    const hasActiveSim = simMeta !== null;
    if (hasActiveSim) {
      simulatedCourseCount += 1;
      acc.simulatedCourseCount += 1;
    }

    const effectiveMeta = simMeta ?? gradeMeta;
    if (effectiveMeta && effectiveMeta.points !== null && credits > 0) {
      const simQp = credits * effectiveMeta.points;
      simulatedQualityPoints += simQp;
      simulatedGpaCredits += credits;
      acc.simQualityPoints += simQp;
      acc.simGpaCredits += credits;
    }
  };

  for (const course of courses) {
    const entry = entries[String(course.id)];
    const credits = sanitizeCredits(
      entry?.creditOverride !== undefined && entry?.creditOverride !== null
        ? entry.creditOverride
        : course.credits
    );
    processCourse(
      course.termId,
      credits,
      entry?.grade ?? null,
      entry?.simulatedGrade ?? null,
      true
    );
  }

  for (const custom of customCourses) {
    const credits = sanitizeCredits(custom.credits);
    processCourse(
      "extra",
      credits,
      custom.grade ?? null,
      custom.simulatedGrade ?? null,
      false
    );
  }

  const gpa = totalGpaCredits > 0 ? totalQualityPoints / totalGpaCredits : null;
  const hasSimulation = simulatedCourseCount > 0;
  const simulatedGpa =
    hasSimulation && simulatedGpaCredits > 0
      ? simulatedQualityPoints / simulatedGpaCredits
      : gpa;

  const gpaDelta =
    hasSimulation && gpa !== null && simulatedGpa !== null
      ? simulatedGpa - gpa
      : hasSimulation && gpa === null && simulatedGpa !== null
      ? simulatedGpa
      : null;

  const terms = Object.fromEntries(
    ALL_TERM_IDS.map((id) => {
      const acc = termAccs[id];
      const termGpa = acc.gpaCredits > 0 ? acc.qualityPoints / acc.gpaCredits : null;
      const termSimGpa =
        acc.simulatedCourseCount > 0 && acc.simGpaCredits > 0
          ? acc.simQualityPoints / acc.simGpaCredits
          : termGpa;
      const termDelta =
        acc.simulatedCourseCount > 0 && termGpa !== null && termSimGpa !== null
          ? termSimGpa - termGpa
          : null;

      const summary: TermGpaSummary = {
        termId: id,
        gpa: termGpa,
        simulatedGpa: termSimGpa,
        gpaDelta: termDelta,
        gpaCredits: acc.gpaCredits,
        simulatedGpaCredits: acc.simGpaCredits,
        totalCurriculumCredits: acc.totalCurriculumCredits,
        gradedCourseCount: acc.gradedCourseCount,
        simulatedCourseCount: acc.simulatedCourseCount,
      };
      return [id, summary];
    })
  ) as Record<TermId, TermGpaSummary>;

  const remainingCurriculumCredits = Math.max(0, totalCurriculumCredits - completedCredits);

  return {
    gpa,
    simulatedGpa,
    gpaDelta,
    hasSimulation,
    simulatedCourseCount,
    totalQualityPoints,
    totalGpaCredits,
    simulatedQualityPoints,
    simulatedGpaCredits,
    completedCredits,
    totalCurriculumCredits,
    remainingCurriculumCredits,
    passedCount,
    failedCount,
    gradedCount,
    standing: getAcademicStanding(gpa),
    simulatedStanding: getAcademicStanding(simulatedGpa),
    gradeDistribution,
    terms,
  };
}

/**
 * Computes the average GPA required across `plannedCredits` new credits
 * to reach `targetGpa`.
 */
export function calculateRequiredGpa(
  currentQualityPoints: number,
  currentGpaCredits: number,
  plannedCredits: number,
  targetGpa: number
): RequiredGpaResult {
  if (
    !Number.isFinite(plannedCredits) ||
    plannedCredits <= 0 ||
    !Number.isFinite(targetGpa) ||
    targetGpa < 0 ||
    targetGpa > 4
  ) {
    return { requiredGpa: null, status: "invalid" };
  }

  const totalTargetPoints = targetGpa * (currentGpaCredits + plannedCredits);
  const neededPoints = totalTargetPoints - currentQualityPoints;
  const required = neededPoints / plannedCredits;

  if (required <= 0) {
    return { requiredGpa: 0, status: "already-achieved" };
  }
  if (required > 4.0) {
    return { requiredGpa: required, status: "impossible" };
  }
  return { requiredGpa: required, status: "achievable" };
}

export function formatGpa(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return value.toFixed(2);
}

export function formatCredits(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "0";
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}
