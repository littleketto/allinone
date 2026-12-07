import type { PrereqAstNode } from "@/core/db/schema";

/**
 * Normalizes an ITU course code such as "MAT  103E" -> "MAT 103E".
 */
export function normalizeCourseCode(raw: string): string {
  return raw
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/**
 * Extracts the branch prefix (e.g. "CEN 202E" -> "CEN").
 */
export function extractBranchCode(courseCode: string): string {
  const normalized = normalizeCourseCode(courseCode);
  const match = normalized.match(/^([A-ZÇĞİÖŞÜ]{2,6})\s+/);
  return match ? match[1] : normalized.split(" ")[0] || "";
}

/**
 * Strips trailing 'E' (English suffix) to detect TR/EN course equivalence.
 * Example: "MAT 103E" -> "MAT 103", "FIZ 101EL" -> "FIZ 101L"
 */
export function baseCourseCode(courseCode: string): string {
  const norm = normalizeCourseCode(courseCode);
  return norm.replace(/E(L)?$/, "$1");
}

type Token =
  | { type: "LPAREN" }
  | { type: "RPAREN" }
  | { type: "AND" }
  | { type: "OR" }
  | { type: "COURSE"; code: string; minGrade: string };

/**
 * Tokenizes ITU OBS prerequisite strings like:
 * "( MAT 102 MIN. DD Veya MAT 102E MIN. DD ) Ve ( FIZ 101E MIN. DD )"
 */
function tokenizePrereq(input: string): { tokens: Token[]; leftover: string[] } {
  const cleaned = input
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || /^yok$/i.test(cleaned) || cleaned === "-") {
    return { tokens: [], leftover: [] };
  }

  const tokens: Token[] = [];
  const leftover: string[] = [];

  // Match parens, operators (Ve / Veya / AND / OR), or course+grade expressions
  const regex =
    /(\()|(\))|\b(veya|or)\b|\b(ve|and)\b|([A-ZÇĞİÖŞÜ]{2,6}\s+\d{3}[A-Z0-9]*)(?:\s+(?:MIN\.?\s*)?([A-Z]{2}))?/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(cleaned)) !== null) {
    const gap = cleaned.slice(lastIndex, match.index).trim();
    if (gap && !/^[,;.\-]+$/.test(gap)) {
      leftover.push(gap);
    }

    if (match[1]) {
      tokens.push({ type: "LPAREN" });
    } else if (match[2]) {
      tokens.push({ type: "RPAREN" });
    } else if (match[3]) {
      tokens.push({ type: "OR" });
    } else if (match[4]) {
      tokens.push({ type: "AND" });
    } else if (match[5]) {
      tokens.push({
        type: "COURSE",
        code: normalizeCourseCode(match[5]),
        minGrade: (match[6] || "DD").toUpperCase(),
      });
    }

    lastIndex = regex.lastIndex;
  }

  const tail = cleaned.slice(lastIndex).trim();
  if (tail && !/^[,;.\-]+$/.test(tail)) {
    leftover.push(tail);
  }

  return { tokens, leftover };
}

/**
 * Recursive descent parser with standard precedence:
 * OR has lower precedence than AND.
 */
class AstParser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  parse(): PrereqAstNode | null {
    if (this.tokens.length === 0) return null;
    const node = this.parseOr();
    return node;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token | undefined {
    return this.tokens[this.pos++];
  }

  private parseOr(): PrereqAstNode | null {
    const left = this.parseAnd();
    if (!left) return null;

    const children: PrereqAstNode[] = [left];
    while (this.peek()?.type === "OR") {
      this.consume();
      const right = this.parseAnd();
      if (right) children.push(right);
    }

    return children.length === 1 ? children[0] : { type: "OR", children };
  }

  private parseAnd(): PrereqAstNode | null {
    const left = this.parsePrimary();
    if (!left) return null;

    const children: PrereqAstNode[] = [left];
    while (this.peek()?.type === "AND") {
      this.consume();
      const right = this.parsePrimary();
      if (right) children.push(right);
    }

    return children.length === 1 ? children[0] : { type: "AND", children };
  }

  private parsePrimary(): PrereqAstNode | null {
    const tok = this.peek();
    if (!tok) return null;

    if (tok.type === "LPAREN") {
      this.consume();
      const inner = this.parseOr();
      if (this.peek()?.type === "RPAREN") {
        this.consume();
      }
      return inner;
    }

    if (tok.type === "COURSE") {
      this.consume();
      return { type: "COURSE", code: tok.code, minGrade: tok.minGrade };
    }

    // Skip unexpected stray tokens gracefully
    this.consume();
    return this.parsePrimary();
  }
}

/**
 * Parses ITU OBS prerequisite text + optional credit/class condition into a structured AST.
 */
export function parsePrerequisiteText(
  rawPrereq: string,
  extraCondition?: string
): PrereqAstNode | null {
  const { tokens, leftover } = tokenizePrereq(rawPrereq);
  const parsed = new AstParser(tokens).parse();

  const extras: PrereqAstNode[] = [];
  const trimmedExtra = (extraCondition || "").replace(/\s+/g, " ").trim();
  if (trimmedExtra && !/^yok$/i.test(trimmedExtra) && trimmedExtra !== "-") {
    extras.push({ type: "OTHER", text: trimmedExtra });
  }
  if (!parsed && leftover.length > 0) {
    extras.push({ type: "OTHER", text: leftover.join(" ") });
  }

  if (!parsed && extras.length === 0) return null;
  if (!parsed) {
    return extras.length === 1 ? extras[0] : { type: "AND", children: extras };
  }
  if (extras.length === 0) return parsed;

  return { type: "AND", children: [parsed, ...extras] };
}

export interface ResolvedPrereqLink {
  sourceCode: string;
  relation: "AND" | "OR";
  minGrade: string;
}

/**
 * Resolves a course's AST against the set of courses present in the active curriculum.
 * Smartly collapses TR/EN equivalents (e.g. "MAT 103 Veya MAT 103E" -> single AND edge from "MAT 103E").
 */
export function resolveCurriculumEdges(
  ast: PrereqAstNode | null,
  curriculumCodes: Set<string>
): ResolvedPrereqLink[] {
  if (!ast) return [];

  // Map base code -> curriculum code (e.g. "MAT 103" -> "MAT 103E")
  const baseToCurriculum = new Map<string, string>();
  for (const code of curriculumCodes) {
    baseToCurriculum.set(baseCourseCode(code), code);
  }

  const resolveCode = (code: string): string | null => {
    const norm = normalizeCourseCode(code);
    if (curriculumCodes.has(norm)) return norm;
    const byBase = baseToCurriculum.get(baseCourseCode(norm));
    return byBase ?? null;
  };

  const results = new Map<string, ResolvedPrereqLink>();

  const walk = (node: PrereqAstNode, insideOr: boolean) => {
    if (node.type === "COURSE") {
      const target = resolveCode(node.code);
      if (target) {
        const existing = results.get(target);
        const rel: "AND" | "OR" = insideOr ? "OR" : "AND";
        // AND takes precedence over OR if same course appears twice
        if (!existing || (existing.relation === "OR" && rel === "AND")) {
          results.set(target, {
            sourceCode: target,
            relation: rel,
            minGrade: node.minGrade,
          });
        }
      }
      return;
    }

    if (node.type === "AND") {
      for (const child of node.children) {
        walk(child, insideOr);
      }
      return;
    }

    if (node.type === "OR") {
      // Check how many DISTINCT curriculum courses appear in this OR branch
      const matchedInOr = new Set<string>();
      const collect = (n: PrereqAstNode) => {
        if (n.type === "COURSE") {
          const r = resolveCode(n.code);
          if (r) matchedInOr.add(r);
        } else if (n.type === "AND" || n.type === "OR") {
          n.children.forEach(collect);
        }
      };
      collect(node);

      // If only 1 distinct curriculum course matches (e.g. MAT 103 Veya MAT 103E),
      // it's effectively a required (AND) edge in this curriculum!
      const effectiveOr = insideOr || matchedInOr.size > 1;
      for (const child of node.children) {
        walk(child, effectiveOr);
      }
    }
  };

  walk(ast, false);
  return Array.from(results.values());
}

export interface PrereqEvaluation {
  eligible: boolean;
  extraNotes: string[];
}

/**
 * Evaluates whether a course's prerequisite AST is satisfied by the user's completed courses.
 * Matches exact codes, TR/EN equivalents (e.g. "MAT 103E" -> "MAT 103"),
 * and transitive course equivalencies (e.g. "CEN 212E" <-> "BLG 212E").
 */
export function evaluatePrerequisites(
  ast: PrereqAstNode | null | undefined,
  completedCourseCodes: Set<string>,
  equivalencies?: Record<string, string[]>
): PrereqEvaluation {
  if (!ast) return { eligible: true, extraNotes: [] };

  const completedBase = new Set<string>();
  for (const c of completedCourseCodes) {
    completedBase.add(baseCourseCode(c));
  }

  // Expand completedBase with transitive equivalent codes (up to 2 hops via BFS)
  if (equivalencies) {
    const queue = Array.from(completedBase);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const eqs = equivalencies[curr];
      if (!eqs) continue;
      for (const eq of eqs) {
        if (!completedBase.has(eq)) {
          completedBase.add(eq);
          queue.push(eq);
        }
      }
    }
  }

  const extraNotes: string[] = [];

  const check = (node: PrereqAstNode): boolean => {
    if (node.type === "COURSE") {
      const norm = normalizeCourseCode(node.code);
      return (
        completedCourseCodes.has(norm) ||
        completedBase.has(baseCourseCode(norm))
      );
    }
    if (node.type === "OTHER") {
      extraNotes.push(node.text);
      return true;
    }
    if (node.type === "AND") {
      return node.children.every(check);
    }
    if (node.type === "OR") {
      return node.children.some(check);
    }
    return true;
  };

  return {
    eligible: check(ast),
    extraNotes,
  };
}
