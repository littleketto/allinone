import type { PrereqAstNode } from "@/core/db/schema";

export type { PrereqAstNode };

export interface ProgramSummary {
  id: number;
  code: string;
  facultyId: string;
  facultyName: string;
  planType: string;
  programCode: string;
  programName: string;
  planPeriod: string;
  language: string;
  sourceUrl: string;
  lastSyncedAt: string | null;
}

export interface ElectiveCourseItem {
  courseCode: string;
  courseTitle: string;
  credits: number | null;
  ects: number | null;
  rawPrereqText?: string;
  prereqAst?: PrereqAstNode | null;
}

export interface DiagramCourseNodeData {
  kind: "course";
  code: string;
  title: string;
  semester: number;
  credits: number | null;
  ects: number | null;
  branchCode: string;
  rawPrereqText: string;
  prereqAst: PrereqAstNode | null;
  prereqCount: number;
  unlocksCount: number;
  [key: string]: unknown;
}

export interface DiagramElectiveNodeData {
  kind: "elective";
  groupCode: string;
  groupName: string;
  semester: number;
  credits: number | null;
  ects: number | null;
  courseCount: number;
  courses: ElectiveCourseItem[];
  [key: string]: unknown;
}

export type DiagramNodeData = DiagramCourseNodeData | DiagramElectiveNodeData;

export interface DiagramNode {
  id: string;
  type: "courseNode" | "electiveNode";
  position: { x: number; y: number };
  data: DiagramNodeData;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  relation: "AND" | "OR";
  minGrade?: string;
  label?: string;
}

export interface ProgramGraphPayload {
  program: ProgramSummary;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  semesters: number[];
  equivalencies: Record<string, string[]>;
  stats: {
    totalCompulsory: number;
    totalElectiveSlots: number;
    totalEdges: number;
  };
}
