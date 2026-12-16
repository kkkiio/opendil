import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export interface ReportCheck {
  readonly id: string;
  readonly label: string;
  readonly pass: boolean | null;
  readonly detail?: string;
}

export interface ReportCase {
  readonly id: string;
  readonly category: string;
  readonly score: number;
  readonly passed: number;
  readonly total: number;
  readonly unscored: number;
  readonly dilNodes: number;
  readonly diagnostics: string;
  readonly checks: readonly ReportCheck[];
  readonly text: string;
  readonly trajectoryFile?: string;
}

export interface Report {
  readonly file: string;
  readonly slug: string;
  readonly model: string;
  readonly capturedAt: string;
  readonly score: number;
  readonly passed: number;
  readonly total: number;
  readonly unscored: number;
  readonly cases: readonly ReportCase[];
}

const dir = path.resolve(process.cwd(), "../benchmarks/reports");

/** Read committed benchmark report JSONs written by `pnpm bench`. Empty until the first run data lands in the repo. */
export function loadReports(): readonly Report[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .flatMap((file) => {
      try {
        const raw = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
        const summary = raw.summary;
        if (!summary?.cases) return [];
        return [
          {
            file,
            slug: file.replace(/\.json$/, ""),
            model: raw.model ?? "unknown",
            capturedAt: raw.generatedAt ?? raw.capturedAt ?? "",
            score: summary.score ?? 0,
            passed: summary.passed ?? 0,
            total: summary.total ?? 0,
            unscored: summary.unscored ?? 0,
            cases: summary.cases.map((c: Record<string, unknown>) => ({
              id: c.id,
              category: c.category,
              score: c.score,
              passed: c.passed,
              total: c.total,
              unscored: c.unscored,
              dilNodes: c.dilNodes,
              diagnostics: c.diagnostics,
              checks: Array.isArray(c.checks) ? c.checks : [],
              text: typeof c.text === "string" ? c.text : "",
              trajectoryFile: typeof c.trajectoryFile === "string" ? c.trajectoryFile : undefined,
            })),
          },
        ];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.score - a.score);
}

/** Short model label: `deepseek/deepseek-v4.1-flash-1214` → `deepseek-v4.1-flash-1214`. */
export function shortModel(model: string): string {
  return model.includes("/") ? model.slice(model.lastIndexOf("/") + 1) : model;
}
