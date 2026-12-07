import {
  pgTable,
  serial,
  text,
  integer,
  real,
  boolean,
  timestamp,
  jsonb,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";

export type PrereqAstNode =
  | { type: "COURSE"; code: string; minGrade: string }
  | { type: "AND"; children: PrereqAstNode[] }
  | { type: "OR"; children: PrereqAstNode[] }
  | { type: "OTHER"; text: string };

export const programs = pgTable(
  "programs",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(), // e.g. "CEN_LS_2729"
    facultyId: text("faculty_id").notNull().default(""),
    facultyName: text("faculty_name").notNull(),
    planType: text("plan_type").notNull().default("lisans"),
    programCode: text("program_code").notNull().default(""), // e.g. "CEN_LS"
    programName: text("program_name").notNull(),
    planPeriod: text("plan_period").notNull(),
    language: text("language").notNull().default("%100 İngilizce"),
    sourceUrl: text("source_url").notNull(),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  },
  (table) => [
    index("programs_faculty_idx").on(table.facultyName),
    index("programs_program_code_idx").on(table.programCode),
  ]
);

export const courses = pgTable(
  "courses",
  {
    code: text("code").primaryKey(), // Normalized e.g. "CEN 102E"
    title: text("title").notNull(),
    credits: real("credits"),
    ects: real("ects"),
    branchCode: text("branch_code").notNull(), // e.g. "CEN", "MAT", "FIZ"
    rawPrereqText: text("raw_prereq_text").notNull().default(""),
    prereqAst: jsonb("prereq_ast").$type<PrereqAstNode | null>(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("courses_branch_code_idx").on(table.branchCode)]
);

export const programCourses = pgTable(
  "program_courses",
  {
    id: serial("id").primaryKey(),
    programId: integer("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    courseCode: text("course_code"), // Null for elective pool slots
    courseTitle: text("course_title").notNull(),
    semester: integer("semester").notNull(), // 1..8
    sortOrder: integer("sort_order").notNull().default(0),
    isElective: boolean("is_elective").notNull().default(false),
    electiveGroupCode: text("elective_group_code"), // e.g. "MT", "TB", "ITB"
    electiveGroupName: text("elective_group_name"),
    electiveGroupUrl: text("elective_group_url"),
    credits: real("credits"),
    ects: real("ects"),
  },
  (table) => [
    index("program_courses_program_idx").on(table.programId),
    index("program_courses_code_idx").on(table.courseCode),
  ]
);

export const electiveGroupCourses = pgTable(
  "elective_group_courses",
  {
    id: serial("id").primaryKey(),
    programId: integer("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    electiveGroupCode: text("elective_group_code").notNull(),
    courseCode: text("course_code").notNull(),
    courseTitle: text("course_title").notNull(),
    credits: real("credits"),
    ects: real("ects"),
  },
  (table) => [
    index("elective_group_courses_lookup_idx").on(
      table.programId,
      table.electiveGroupCode
    ),
  ]
);

export const courseEquivalencies = pgTable(
  "course_equivalencies",
  {
    courseCode: text("course_code").notNull(), // Base code e.g. "CEN 212"
    equivalentCode: text("equivalent_code").notNull(), // Base code e.g. "BLG 212"
  },
  (table) => [
    primaryKey({ columns: [table.courseCode, table.equivalentCode] }),
    index("course_eq_course_idx").on(table.courseCode),
  ]
);

export type ProgramRow = typeof programs.$inferSelect;
export type CourseRow = typeof courses.$inferSelect;
export type ProgramCourseRow = typeof programCourses.$inferSelect;
export type ElectiveGroupCourseRow = typeof electiveGroupCourses.$inferSelect;
export type CourseEquivalencyRow = typeof courseEquivalencies.$inferSelect;
