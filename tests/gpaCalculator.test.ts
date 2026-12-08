import { describe, expect, it } from "vitest";
import {
  calculateGpaSummary,
  calculateRequiredGpa,
  getAcademicStanding,
  ITU_GRADE_MAP,
} from "@/modules/itu-gpa/engine/gpaCalculator";
import type {
  CourseGradeEntry,
  CurriculumCourseItem,
  CustomCourseEntry,
} from "@/modules/itu-gpa/types";

function makeCourse(
  id: number,
  semester: number,
  code: string,
  credits: number
): CurriculumCourseItem {
  return {
    id,
    termId: `sem-${semester}` as CurriculumCourseItem["termId"],
    semester,
    sortOrder: id,
    isElective: false,
    courseCode: code,
    courseTitle: `Course ${code}`,
    electiveGroupCode: null,
    electiveGroupName: null,
    credits,
    ects: credits * 1.5,
  };
}

describe("ITU GPA Calculator Engine", () => {
  it("supports all official ITU plus grades and computes weighted AGNO & DNO", () => {
    const courses = [
      makeCourse(1, 1, "MAT 103E", 4), // BA+ (3.75) -> 15.0
      makeCourse(2, 1, "FIZ 101E", 3), // CC+ (2.25) -> 6.75
      makeCourse(3, 2, "BLG 102E", 3), // AA (4.00) -> 12.0
      makeCourse(4, 2, "MAT 104E", 4), // DD (1.00) -> 4.0 (passed in ITU)
    ];

    const entries: Record<string, CourseGradeEntry> = {
      "1": { grade: "BA+" },
      "2": { grade: "CC+" },
      "3": { grade: "AA" },
      "4": { grade: "DD" },
    };

    const result = calculateGpaSummary(courses, entries);

    // Total points = 15 + 6.75 + 12 + 4 = 37.75, Total credits = 14
    expect(result.totalGpaCredits).toBe(14);
    expect(result.totalQualityPoints).toBeCloseTo(37.75, 5);
    expect(result.gpa).toBeCloseTo(37.75 / 14, 5);
    expect(result.passedCount).toBe(4);
    expect(result.failedCount).toBe(0);
    expect(result.completedCredits).toBe(14);

    // Term 1 DNO = (15 + 6.75) / 7 = 21.75 / 7
    expect(result.terms["sem-1"].gpa).toBeCloseTo(21.75 / 7, 5);
    // Term 2 DNO = (12 + 4) / 7 = 16 / 7
    expect(result.terms["sem-2"].gpa).toBeCloseTo(16 / 7, 5);
  });

  it("includes FF and VF in GPA denominator with 0 quality points", () => {
    const courses = [
      makeCourse(1, 1, "MAT 103E", 4), // AA -> 16
      makeCourse(2, 1, "FIZ 101E", 3), // FF -> 0
      makeCourse(3, 1, "KIM 101E", 3), // VF -> 0
    ];

    const entries: Record<string, CourseGradeEntry> = {
      "1": { grade: "AA" },
      "2": { grade: "FF" },
      "3": { grade: "VF" },
    };

    const result = calculateGpaSummary(courses, entries);

    expect(result.totalGpaCredits).toBe(10);
    expect(result.gpa).toBeCloseTo(1.6, 5);
    expect(result.passedCount).toBe(1);
    expect(result.failedCount).toBe(2);
    expect(result.completedCredits).toBe(4);
    expect(result.standing.level).toBe("probation");
  });

  it("excludes BL, M, BZ and 0-credit courses from GPA calculation", () => {
    const courses = [
      makeCourse(1, 1, "MAT 103E", 4), // BB (3.0) -> 12
      makeCourse(2, 1, "ATA 101", 0), // AA, 0 credit -> excluded from GPA
      makeCourse(3, 1, "DAN 102", 0), // BL, 0 credit -> excluded
      makeCourse(4, 1, "ING 100", 3), // M (Muaf) -> excluded from GPA, counts as completed
      makeCourse(5, 1, "STJ 101", 2), // BZ -> excluded from GPA, not completed
    ];

    const entries: Record<string, CourseGradeEntry> = {
      "1": { grade: "BB" },
      "2": { grade: "AA" },
      "3": { grade: "BL" },
      "4": { grade: "M" },
      "5": { grade: "BZ" },
    };

    const result = calculateGpaSummary(courses, entries);

    expect(result.totalGpaCredits).toBe(4);
    expect(result.gpa).toBeCloseTo(3.0, 5);
    expect(result.completedCredits).toBe(7); // MAT 103E (4) + ING 100 (3) + 0-credit passed
    expect(result.passedCount).toBe(4);
    expect(result.failedCount).toBe(0);
  });

  it("classifies ITU academic standing thresholds including 2.25 probation/credit cutoff", () => {
    expect(getAcademicStanding(null).level).toBe("none");
    expect(getAcademicStanding(3.5).level).toBe("high-honor");
    expect(getAcademicStanding(3.0).level).toBe("honor");
    expect(getAcademicStanding(2.25).level).toBe("good");
    expect(getAcademicStanding(2.24).level).toBe("probation-credit");
    expect(getAcademicStanding(2.0).level).toBe("probation-credit");
    expect(getAcademicStanding(1.99).level).toBe("probation");
  });

  it("simulates course retakes by replacing old grade without double-counting credits", () => {
    const courses = [
      makeCourse(1, 1, "MAT 103E", 4), // FF -> simulated BA (3.5)
      makeCourse(2, 1, "FIZ 101E", 4), // BB (3.0) -> unchanged
      makeCourse(3, 2, "BLG 102E", 2), // ungraded -> simulated AA (4.0)
    ];

    const entries: Record<string, CourseGradeEntry> = {
      "1": { grade: "FF", simulatedGrade: "BA" },
      "2": { grade: "BB" },
      "3": { grade: null, simulatedGrade: "AA" },
    };

    const result = calculateGpaSummary(courses, entries);

    // Current: (0 + 12) / 8 = 1.50
    expect(result.gpa).toBeCloseTo(1.5, 5);
    expect(result.totalGpaCredits).toBe(8);

    // Simulated: MAT 103E replaced with BA (14), FIZ 101E stays BB (12), BLG 102E added as AA (8)
    // Total simulated = (14 + 12 + 8) / (4 + 4 + 2) = 34 / 10 = 3.40
    expect(result.hasSimulation).toBe(true);
    expect(result.simulatedCourseCount).toBe(2);
    expect(result.simulatedGpaCredits).toBe(10);
    expect(result.simulatedGpa).toBeCloseTo(3.4, 5);
    expect(result.gpaDelta).toBeCloseTo(1.9, 5);
    expect(result.simulatedStanding.level).toBe("honor");
  });

  it("includes custom extra courses in the extra-curriculum section", () => {
    const courses = [makeCourse(1, 1, "MAT 103E", 4)];
    const entries: Record<string, CourseGradeEntry> = {
      "1": { grade: "CC" }, // 4 * 2.0 = 8
    };
    const customCourses: CustomCourseEntry[] = [
      {
        id: "c1",
        termId: "extra",
        code: "SNT 101",
        title: "Sanat Tarihi",
        credits: 2,
        grade: "AA", // 2 * 4.0 = 8
      },
      {
        id: "c2",
        termId: "extra",
        code: "ITB 205",
        title: "Ekonomi",
        credits: 3,
        grade: "BA", // 3 * 3.5 = 10.5
      },
    ];

    const result = calculateGpaSummary(courses, entries, customCourses);

    // Overall: (8 + 8 + 10.5) / 9 = 26.5 / 9
    expect(result.totalGpaCredits).toBe(9);
    expect(result.gpa).toBeCloseTo(26.5 / 9, 5);

    // Term sem-1 DNO: 8 / 4 = 2.0
    expect(result.terms["sem-1"].gpa).toBeCloseTo(2.0, 5);

    // Extra section avg: (8 + 10.5) / 5 = 3.7
    expect(result.terms["extra"].gpa).toBeCloseTo(3.7, 5);
    expect(result.terms["extra"].gpaCredits).toBe(5);
  });

  it("calculates required GPA for target AGNO correctly", () => {
    // Current: 60 points over 20 credits (3.00 AGNO)
    // Target: 3.25 over +20 planned credits -> need 3.25*40 - 60 = 70 points -> 3.50 avg
    const achievable = calculateRequiredGpa(60, 20, 20, 3.25);
    expect(achievable.status).toBe("achievable");
    expect(achievable.requiredGpa).toBeCloseTo(3.5, 5);

    // Impossible (> 4.00)
    const impossible = calculateRequiredGpa(40, 20, 10, 3.5);
    expect(impossible.status).toBe("impossible");
    expect(impossible.requiredGpa).toBeGreaterThan(4.0);

    // Already achieved
    const achieved = calculateRequiredGpa(80, 20, 10, 2.0);
    expect(achieved.status).toBe("already-achieved");
  });

  it("exposes exact ITU coefficients for all letter grades", () => {
    expect(ITU_GRADE_MAP["AA"].points).toBe(4.0);
    expect(ITU_GRADE_MAP["BA+"].points).toBe(3.75);
    expect(ITU_GRADE_MAP["DD+"].points).toBe(1.25);
    expect(ITU_GRADE_MAP["DD"].points).toBe(1.0);
    expect(ITU_GRADE_MAP["FF"].points).toBe(0.0);
    expect(ITU_GRADE_MAP["VF"].points).toBe(0.0);
    expect(ITU_GRADE_MAP["BL"].points).toBeNull();
  });
});
