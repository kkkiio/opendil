import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export interface Example {
  readonly category: string;
  readonly slug: string;
  readonly title: string;
  readonly source: string;
}

// Astro runs the build/dev server with the site directory as cwd.
const root = path.resolve(process.cwd(), "../examples");

const ORDER = ["basics", "flow", "comparisons", "metrics", "svg", "interactive"];

const humanize = (slug: string) =>
  slug
    .split("-")
    .map((word, index) => (index === 0 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");

/** Read the curated examples corpus from the repo root, grouped by category directory. */
export function loadExamples(): readonly Example[] {
  const examples: Example[] = [];
  for (const category of ORDER) {
    const dir = path.join(root, category);
    let files: string[];
    try {
      files = readdirSync(dir).filter((file) => file.endsWith(".dil.md"));
    } catch {
      continue;
    }
    for (const file of files.sort()) {
      const slug = file.replace(/\.dil\.md$/, "");
      examples.push({
        category,
        slug,
        title: humanize(slug),
        source: readFileSync(path.join(dir, file), "utf8"),
      });
    }
  }
  return examples;
}

export function findExample(category: string, slug: string): Example | undefined {
  return loadExamples().find((example) => example.category === category && example.slug === slug);
}
