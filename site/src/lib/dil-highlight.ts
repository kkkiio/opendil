import { createHighlighter, type Highlighter } from "shiki";

/**
 * DIL is a Markdown superset with JSX-like tags, so the `mdx` grammar highlights it
 * well. One shared highlighter instance for the whole build.
 */
let instance: Promise<Highlighter> | undefined;

function highlighter(): Promise<Highlighter> {
  instance ??= createHighlighter({ themes: ["solarized-light"], langs: ["mdx"] });
  return instance;
}

export async function highlightDil(source: string): Promise<string> {
  const shiki = await highlighter();
  return shiki.codeToHtml(source, { lang: "mdx", theme: "solarized-light" });
}
