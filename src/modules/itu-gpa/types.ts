import type { ProgramSummary } from "@/modules/itu-prereq/types";

export type { ProgramSummary };

export type GpaLetterGrade =
  | "AA"
  | "BA+"
  | "BA"
  | "BB+"
  | "BB"
  | "CB+"
  | "CB"
  | "CC+"
  | "CC"
  | "DC+"
  | "DC"
  | "DD+"
  | "DD"
  | "FF"
  | "VF";

export type NonGpaLetterGrade = "BL" | "BZ" | "M";

export type LetterGrade = GpaLetterGrade | NonGpaLetterGrade;

export type GradeCategory = "passed" | "failed" | "non-gpa";

export interface GradeMeta {
  grade: LetterGrade;
  points: number | null; // null for non-GPA grades (BL, BZ, M)
  category: GradeCategory;
  countsAsPassed: boolean;
  label: string;
}

export type NormalTermId =
  | "sem-1"
  | "sem-2"
  | "sem-3"
  | "sem-4"
  | "sem-5"
  | "sem-6"
  | "sem-7"
  | "sem-8";

export type ExtraTermId = "extra";

export type TermId = NormalTermId | ExtraTermId;

export interface TermDefinition {
  id: TermId;
  label: string;
  shortLabel: string;
  isExtra: boolean;
  semesterNumber?: number; // 1..8 for normal semesters
}

export interface CurriculumCourseItem {
  id: number; // program_courses.id
  termId: NormalTermId;
  semester: number;
  sortOrder: number;
  isElective: boolean;
  courseCode: string | null;
  courseTitle: string;
  electiveGroupCode: string | null;
  electiveGroupName: string | null;
  credits: number | null;
  ects: number | null;
}

export interface ProgramCurriculumPayload {
  program: ProgramSummary;
  courses: CurriculumCourseItem[];
  semesters: number[];
}

export interface CourseGradeEntry {
  grade: LetterGrade | null;
  simulatedGrade?: LetterGrade | null;
  creditOverride?: number | null;
  selectedElectiveCode?: string | null;
  selectedElectiveTitle?: string | null;
}

export interface CustomCourseEntry {
  id: string;
  termId: TermId;
  code: string;
  title: string;
  credits: number;
  grade: LetterGrade | null;
  simulatedGrade?: LetterGrade | null;
}

export interface PersistedGpaState {
  version: 1;
  programId: number;
  entries: Record<string, CourseGradeEntry>; // key = String(programCourse.id)
  customCourses: CustomCourseEntry[];
  updatedAt: string;
}

export interface GpaSnapshot {
  id: string;
  name: string;
  programId: number;
  gpa: number | null;
  gradedCount: number;
  entries: Record<string, CourseGradeEntry>;
  customCourses: CustomCourseEntry[];
  createdAt: string;
}

export type AcademicStandingLevel =
  | "none"
  | "high-honor"
  | "honor"
  | "good"
  | "probation-credit"
  | "probation";

export interface AcademicStanding {
  level: AcademicStandingLevel;
  label: string;
  creditLimitText: string;
  description: string;
}

export interface TermGpaSummary {
  termId: TermId;
  gpa: number | null;
  simulatedGpa: number | null;
  gpaDelta: number | null;
  gpaCredits: number;
  simulatedGpaCredits: number;
  totalCurriculumCredits: number;
  gradedCourseCount: number;
  simulatedCourseCount: number;
}

export interface OverallGpaSummary {
  gpa: number | null;
  simulatedGpa: number | null;
  gpaDelta: number | null;
  hasSimulation: boolean;
  simulatedCourseCount: number;

  totalQualityPoints: number;
  totalGpaCredits: number;
  simulatedQualityPoints: number;
  simulatedGpaCredits: number;

  completedCredits: number; // passed courses (including BL/M with credits)
  totalCurriculumCredits: number;
  remainingCurriculumCredits: number;

  passedCount: number;
  failedCount: number;
  gradedCount: number;

  standing: AcademicStanding;
  simulatedStanding: AcademicStanding;

  gradeDistribution: Partial<Record<LetterGrade, number>>;
  terms: Record<TermId, TermGpaSummary>;
}

export interface RequiredGpaResult {
  requiredGpa: number | null;
  status: "achievable" | "already-achieved" | "impossible" | "invalid";
}
