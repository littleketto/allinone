import { describe, expect, it } from "vitest";
import {
  evaluatePrerequisites,
  normalizeCourseCode,
  parsePrerequisiteText,
  resolveCurriculumEdges,
} from "@/modules/itu-prereq/parser/prereqParser";

describe("ITU Prerequisite Parser", () => {
  it("normalizes ITU course codes", () => {
    expect(normalizeCourseCode("  mat   103e ")).toBe("MAT 103E");
    expect(normalizeCourseCode("CEN\u00a0202E")).toBe("CEN 202E");
  });

  it("parses simple single prerequisite", () => {
    const ast = parsePrerequisiteText("MAT 103E MIN. DD");
    expect(ast).toEqual({
      type: "COURSE",
      code: "MAT 103E",
      minGrade: "DD",
    });
  });

  it("parses nested OR/AND expressions from real ITU OBS output", () => {
    const raw =
      "( MAT 102 MIN. DD Veya MAT 102E MIN. DD ) Veya ( MAT 104 MIN. DD Veya MAT 104E MIN. DD )";
    const ast = parsePrerequisiteText(raw);
    expect(ast?.type).toBe("OR");

    // In a curriculum that only has MAT 104E, it should collapse to a single AND edge from MAT 104E
    const edges = resolveCurriculumEdges(ast, new Set(["MAT 103E", "MAT 104E", "CEN 202E"]));
    expect(edges).toEqual([
      { sourceCode: "MAT 104E", relation: "AND", minGrade: "DD" },
    ]);
  });

  it("distinguishes AND vs genuine OR between two different curriculum courses", () => {
    const raw = "( CEN 102E MIN. DD Veya CEN 103E MIN. DD ) Ve MAT 103E MIN. CC";
    const ast = parsePrerequisiteText(raw);
    const edges = resolveCurriculumEdges(
      ast,
      new Set(["CEN 102E", "CEN 103E", "MAT 103E", "CEN 215E"])
    );

    expect(edges).toEqual(
      expect.arrayContaining([
        { sourceCode: "CEN 102E", relation: "OR", minGrade: "DD" },
        { sourceCode: "CEN 103E", relation: "OR", minGrade: "DD" },
        { sourceCode: "MAT 103E", relation: "AND", minGrade: "CC" },
      ])
    );
  });

  it("preserves extra credit/class prerequisites as OTHER node", () => {
    const ast = parsePrerequisiteText("CEN 311E MIN. DD", "En az 90 kredi");
    expect(ast).toEqual({
      type: "AND",
      children: [
        { type: "COURSE", code: "CEN 311E", minGrade: "DD" },
        { type: "OTHER", text: "En az 90 kredi" },
      ],
    });
  });

  it("returns null for empty or 'Yok' prerequisite strings", () => {
    expect(parsePrerequisiteText("")).toBeNull();
    expect(parsePrerequisiteText("Yok")).toBeNull();
    expect(parsePrerequisiteText("-")).toBeNull();
  });

  it("evaluates prerequisite eligibility with TR/EN equivalence and AND/OR rules", () => {
    const ast = parsePrerequisiteText(
      "( MAT 103 MIN. DD Veya MAT 103E MIN. DD ) Ve ( CEN 102E MIN. DD Veya CEN 103E MIN. DD )"
    );
    expect(evaluatePrerequisites(ast, new Set(["MAT 103E"])).eligible).toBe(false);
    expect(
      evaluatePrerequisites(ast, new Set(["MAT 103E", "CEN 102E"])).eligible
    ).toBe(true);
    expect(evaluatePrerequisites(null, new Set()).eligible).toBe(true);

    // Transitive equivalency: CEN 212E satisfies BLG 212E prerequisite
    const blgAst = parsePrerequisiteText("BLG 212E MIN. DD");
    const eqMap = { "CEN 212": ["BLG 212"], "BLG 212": ["CEN 212"] };
    expect(
      evaluatePrerequisites(blgAst, new Set(["CEN 212E"]), eqMap).eligible
    ).toBe(true);
  });
});
