#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderPromptExamplesModule } from "../src/prompt-example-codegen.ts";
import { DIL_PROMPT_EXAMPLE_SOURCES } from "../src/prompt-example-manifest.ts";

const dir = dirname(fileURLToPath(import.meta.url));
const examplesDir = resolve(dir, "../../../examples");
const outFile = resolve(dir, "../src/prompt-examples.gen.ts");
const files = new Set(DIL_PROMPT_EXAMPLE_SOURCES.map(({ file }) => file));

writeFileSync(
  outFile,
  renderPromptExamplesModule((file) => {
    if (!files.has(file)) throw new Error(`Unknown prompt example ${file}`);
    return readFileSync(join(examplesDir, file), "utf8");
  }),
  "utf8",
);
console.log(`generated: ${outFile}`);
