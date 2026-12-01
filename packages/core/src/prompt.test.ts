import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Tiktoken } from "js-tiktoken/lite";
import o200kBase from "js-tiktoken/ranks/o200k_base";
import { compileDil, parseDocument } from "./index.ts";
import { DIL_PROMPT_EXAMPLES, DIL_SYSTEM_PROMPT } from "./prompt.ts";
import { renderPromptExamplesModule } from "./prompt-example-codegen.ts";
import { DIL_PROMPT_EXAMPLE_SOURCES } from "./prompt-example-manifest.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const examplesDir = resolve(here, "../../../examples");
const update = process.env.UPDATE_SNAPSHOTS === "1";

function readExample(file: string): string {
  return readFileSync(join(examplesDir, file), "utf8");
}

test("every prompt example parses and compiles without diagnostics", () => {
  for (const [name, source] of Object.entries(DIL_PROMPT_EXAMPLES)) {
    const document = parseDocument(source, { isStreaming: false });
    assert.deepEqual(
      document.diagnostics.map((diagnostic) => diagnostic.code),
      [],
      `${name} example must parse cleanly`,
    );
    assert.doesNotThrow(() => compileDil(document), `${name} example must compile`);
  }
});

test("prompt-examples.gen.ts matches the public examples corpus", () => {
  const actual = readFileSync(new URL("./prompt-examples.gen.ts", import.meta.url), "utf8");
  assert.equal(
    actual,
    renderPromptExamplesModule(readExample),
    "packages/core/src/prompt-examples.gen.ts is stale — run pnpm --filter @kkkiio/dil-core gen",
  );
});

test("prompt examples cover every generated source", () => {
  assert.deepEqual(
    Object.keys(DIL_PROMPT_EXAMPLES).sort(),
    DIL_PROMPT_EXAMPLE_SOURCES.map(({ exportName }) => exportName.replace("DIL_EXAMPLE_", "").toLowerCase()).sort(),
  );
});

test("DIL system prompt token count matches the snapshot", () => {
  const tokenizer = new Tiktoken(o200kBase);
  const actual = `${JSON.stringify({ encoding: "o200k_base", tokens: tokenizer.encode(DIL_SYSTEM_PROMPT).length }, null, 2)}\n`;
  const path = join(here, "prompt.tokens.json");
  if (update) {
    writeFileSync(path, actual);
    return;
  }
  assert.ok(
    existsSync(path),
    "missing prompt.tokens.json — run UPDATE_SNAPSHOTS=1 pnpm --filter @kkkiio/dil-core test",
  );
  assert.equal(readFileSync(path, "utf8"), actual);
});
