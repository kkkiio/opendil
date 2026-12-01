import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export interface ReportSummary {
  readonly file: string;
  readonly provider: string;
  readonly model: string;
  readonly score: number;
}

const dir = path.resolve(process.cwd(), "../benchmarks/reports");

/** Read committed benchmark report JSONs. Empty until the first run data lands in the repo. */
export function loadReportSummaries(): readonly ReportSummary[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .flatMap((file) => {
      try {
        const report = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
        return [{ file, provider: report.provider ?? "", model: report.model ?? "", score: report.score ?? 0 }];
      } catch {
        return [];
      }
    });
}
