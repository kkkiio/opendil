/**
 * OpenDIL benchmark runner — "can this model actually emit DIL?"
 *
 *   pnpm bench                                      # generate with a live model and score
 *   pnpm bench -- --model deepseek-flash --runs 3
 *   pnpm bench -- --rescore reports/<file>.json     # re-score the answers embedded in a report
 *
 * Reports are the only persisted artifact: each run writes one immutable JSON per
 * model into `reports/`, embedding every case's raw answer text, so `--rescore`
 * needs nothing else.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { DIL_CASES, DIL_SYSTEM_PROMPT } from "./cases.ts";
import { DilEvalScorer } from "./rendered/render-scoring.ts";
import { createPiAgentRunner } from "./runners/pi-agent.ts";
import type { BenchmarkRunner } from "./runners/types.ts";
import { type CaseResult, summarize, type VariantSummary } from "./scoring.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const BENCH_ROOT = join(HERE, "..");
const REPO_ROOT = join(BENCH_ROOT, "..");
const REPORTS = join(BENCH_ROOT, "reports");

interface Options {
  readonly provider: string;
  readonly model: string;
  readonly runs: number;
  readonly rescore?: string;
  readonly caseIds: readonly string[];
}

function parseOptions(argv: readonly string[]): Options {
  const option = (name: string): string | undefined => {
    const index = argv.indexOf(`--${name}`);
    return index >= 0 ? argv[index + 1] : undefined;
  };
  const runs = Number(option("runs") ?? process.env.DIL_EVAL_RUNS ?? "1");
  return {
    provider: option("provider") ?? process.env.DIL_EVAL_PROVIDER ?? "deepseek",
    model: option("model") ?? process.env.DIL_EVAL_MODEL ?? "deepseek-flash",
    runs: Number.isFinite(runs) && runs > 0 ? Math.floor(runs) : 1,
    rescore: option("rescore"),
    caseIds: argv.filter(
      (argument, index) =>
        !argument.startsWith("--") && !["--model", "--provider", "--runs", "--rescore"].includes(argv[index - 1]),
    ),
  };
}

function scorerVersion(): string {
  try {
    const sha = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: REPO_ROOT }).toString().trim();
    const dirty = execFileSync("git", ["status", "--porcelain", "--", "benchmarks"], { cwd: REPO_ROOT })
      .toString()
      .trim();
    return dirty ? `${sha}-dirty` : sha;
  } catch {
    return "unknown";
  }
}

function relativeTrajectory(result: CaseResult): CaseResult {
  if (!result.trajectoryFile || !isAbsolute(result.trajectoryFile)) return result;
  const rel = relative(REPO_ROOT, result.trajectoryFile);
  if (rel.startsWith("..")) return result;
  return { ...result, trajectoryFile: rel };
}

async function runCases(options: Options, generator: BenchmarkRunner, scorer: DilEvalScorer): Promise<VariantSummary> {
  const cases: CaseResult[] = [];
  for (const dilCase of DIL_CASES) {
    if (options.caseIds.length && !options.caseIds.includes(dilCase.id)) continue;
    for (let run = 1; run <= options.runs; run++) {
      const answered = await generator.run(dilCase.prompt, {
        projectRepo: dilCase.projectRepo,
        caseId: dilCase.id,
      });
      const result = await scorer.score(dilCase, answered.text, answered);
      cases.push(result);
      const toolsInfo = answered.toolCallCount !== undefined ? `  tools:${answered.toolCallCount}` : "";
      process.stdout.write(
        `  ${dilCase.id.padEnd(12)} run ${run}  ${String(result.score).padStart(3)}%  (${result.passed}/${result.total})${toolsInfo}  ${result.diagnostics}\n`,
      );
    }
  }
  return summarize("with-dil", cases);
}

async function rescoreCases(path: string, options: Options, scorer: DilEvalScorer): Promise<VariantSummary | null> {
  if (!existsSync(path)) throw new Error(`report not found: ${path}`);
  const report = JSON.parse(readFileSync(path, "utf8"));
  const cases: CaseResult[] = [];
  for (const existing of report.summary?.cases ?? []) {
    if (options.caseIds.length && !options.caseIds.includes(existing.id)) continue;
    const dilCase = DIL_CASES.find((candidate) => candidate.id === existing.id);
    if (!dilCase) {
      process.stderr.write(`  unknown case ${existing.id} in report, skipped\n`);
      continue;
    }
    if (typeof existing.text !== "string") {
      process.stderr.write(`  case ${existing.id} has no embedded answer text, skipped\n`);
      continue;
    }
    const result = await scorer.score(dilCase, existing.text, undefined);
    cases.push({
      ...existing,
      ...result,
      toolCallCount: existing.toolCallCount,
      toolNames: existing.toolNames,
      assistantTurns: existing.assistantTurns,
      trajectoryFile: existing.trajectoryFile,
    });
    process.stdout.write(
      `  ${dilCase.id.padEnd(12)} rescore  ${String(result.score).padStart(3)}%  (${result.passed}/${result.total})  ${result.diagnostics}\n`,
    );
  }
  return cases.length > 0 ? summarize("with-dil", cases) : null;
}

function printableReport(summary: VariantSummary, model: string): string {
  const lines: string[] = [];
  lines.push(`# DIL benchmark — ${model}`, "");
  lines.push(`model: ${model}`, "");
  lines.push(`## ${summary.variant}`, "");
  lines.push(
    "| case | category | score | scoring coverage | DIL nodes | diagnostics |",
    "| --- | --- | ---: | ---: | ---: | --- |",
  );
  for (const result of summary.cases) {
    lines.push(
      `| ${result.id} | ${result.category} | ${result.score}% | ${result.total}/${result.total + result.unscored} | ${result.dilNodes} | ${result.diagnostics} |`,
    );
  }
  lines.push("");
  for (const result of summary.cases) {
    const failed = result.checks.filter((check) => check.pass === false);
    const unscored = result.checks.filter((check) => check.pass === null);
    lines.push(
      `- **${result.id}** ${result.passed}/${result.total}${failed.length ? ` — missed: ${failed.map((check) => check.label).join("; ")}` : ""}`,
    );
    for (const check of [...failed, ...unscored]) {
      lines.push(
        `  - ${check.id}${check.pass === null ? " (unscored)" : ""}${check.detail ? ` — ${check.detail}` : ""}`,
      );
    }
  }
  lines.push("");
  return lines.join("\n");
}

function writeReport(summary: VariantSummary, meta: { model: string; generatedAt: string; fileName: string }): void {
  const fixed = {
    ...summary,
    cases: summary.cases.map(relativeTrajectory),
  };
  const body = `${JSON.stringify(
    {
      schemaVersion: 1,
      model: meta.model,
      generatedAt: meta.generatedAt,
      scoredAt: new Date().toISOString(),
      scorerVersion: scorerVersion(),
      summary: fixed,
    },
    null,
    2,
  )}\n`;
  const out = join(REPORTS, meta.fileName);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, body);
  process.stdout.write(`\nreport: ${out}\n`);
}

function slugify(label: string): string {
  return label.replaceAll("/", "-").replaceAll(" ", "-");
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const scorer = new DilEvalScorer(options.provider);

  if (options.rescore) {
    const existing = JSON.parse(readFileSync(options.rescore, "utf8"));
    const summary = await rescoreCases(options.rescore, options, scorer).finally(() => scorer.close());
    if (!summary) throw new Error("nothing rescored");
    process.stdout.write(`\n${printableReport(summary, existing.model ?? "unknown")}\n`);
    const slug = slugify(existing.model ?? "unknown");
    writeReport(summary, {
      model: existing.model ?? "unknown",
      generatedAt: existing.generatedAt ?? existing.capturedAt ?? "",
      fileName: `${slug}.rescored.json`,
    });
    return;
  }

  const generator = await createPiAgentRunner({
    provider: options.provider,
    model: options.model,
    dilPrompt: DIL_SYSTEM_PROMPT,
  });
  process.stdout.write(`model: ${generator.label}\n`);
  const generatedAt = new Date().toISOString();
  const summary = await runCases(options, generator, scorer).finally(() => scorer.close());
  process.stdout.write(`\n${printableReport(summary, generator.label)}\n`);
  writeReport(summary, {
    model: generator.label,
    generatedAt,
    fileName: `${slugify(generator.label)}.json`,
  });
}

await main();
