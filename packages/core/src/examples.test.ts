import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { compileDil, parseDocument } from "./index.ts";

const examplesDir = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../../examples");

function scan(directory = examplesDir): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory() && entry.name !== "preview") return scan(path);
    return entry.isFile() && entry.name.endsWith(".dil.md") ? [path] : [];
  });
}

test("every public example parses and compiles without diagnostics", () => {
  const examples = scan();
  assert.ok(examples.length >= 10, "the public examples corpus should not be empty");
  for (const path of examples) {
    const id = relative(examplesDir, path);
    const document = parseDocument(readFileSync(path, "utf8"), { isStreaming: false });
    assert.deepEqual(
      document.diagnostics.map((diagnostic) => diagnostic.code),
      [],
      `${id} must parse cleanly`,
    );
    assert.doesNotThrow(() => compileDil(document), `${id} must compile`);
  }
});
