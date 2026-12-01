import { DIL_PROMPT_EXAMPLE_SOURCES } from "./prompt-example-manifest.ts";

export function renderPromptExamplesModule(readExample: (file: string) => string): string {
  const lines = [
    "// Generated from examples/**/*.dil.md — do not edit manually.",
    "// Run `pnpm --filter @kkkiio/dil-core gen` to regenerate.",
    "",
  ];
  for (const { exportName, file } of DIL_PROMPT_EXAMPLE_SOURCES) {
    lines.push(`export const ${exportName} = ${JSON.stringify(readExample(file).trim())};`);
  }
  lines.push("");
  return lines.join("\n");
}
