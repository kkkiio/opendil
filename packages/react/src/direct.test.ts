import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
// The SSG guarantee is about the artifact a host ships, so this suite runs against the
// built `dist/` — the package script builds core, runtime, and react first.
import { DilRenderer } from "../dist/index.js";

test("direct mode bakes dynamic DIL into the server-rendered HTML", () => {
  const source = [
    "<box border padding={2}>",
    "{#each ['写代码', '跑测试'] as task, i}",
    '  <row gap={2}><badge>{i + 1}</badge><text color="secondary">{task}</text></row>',
    "{/each}",
    "</box>",
  ].join("\n");
  const html = renderToString(createElement(DilRenderer, { source, execution: "direct" }));
  assert.match(html, /写代码/);
  assert.match(html, /跑测试/);
  assert.ok(!html.includes("whitespace-pre-wrap"), "must not render the fallback shell");
});

test("direct mode resolves static documents too (single compiled shape)", () => {
  const html = renderToString(createElement(DilRenderer, { source: "普通正文段落", execution: "direct" }));
  assert.match(html, /普通正文段落/);
  assert.ok(!html.includes("whitespace-pre-wrap"));
});

test("a broken program renders its fallback instead of throwing", () => {
  const html = renderToString(
    createElement(DilRenderer, { source: "{@body throw new Error('boom')}\n\n正文", execution: "direct" }),
  );
  assert.ok(html.includes("whitespace-pre-wrap"), "the degraded markdown shell");
  assert.match(html, /正文/);
});

test("sandbox mode defers resolution to the client", () => {
  // The iframe only exists in a browser, so a static build can never resolve there —
  // the fallback ships and the sandbox upgrades it after hydration.
  const html = renderToString(createElement(DilRenderer, { source: "正文", execution: "sandbox" }));
  assert.ok(html.includes("whitespace-pre-wrap"));
});

test("the error tally lands on the root as data-dil-errors", () => {
  const html = renderToString(createElement(DilRenderer, { source: "<text>{boom()}</text>", execution: "direct" }));
  assert.match(html, /data-dil-errors="1"/);
});

test("a seeded view state restores the card before its first render", () => {
  for (const spacing of ["", " ", " /* initial value */ "]) {
    const source = [`{@body const [count, setCount] = DIL.useState${spacing}(0)}`, "<text>{count}</text>"].join("\n");
    const html = renderToString(
      createElement(DilRenderer, { source, execution: "direct", viewState: { root: { count: 7 } } }),
    );
    assert.match(html, />7</);
  }
});

test("the form-control family renders: checkbox, input, form", () => {
  const source = [
    "{@body const [ok, setOk] = DIL.useState(false)}",
    "<form gap={2} onSubmit={() => setOk(true)}>",
    '<input value="备注" onChange={() => undefined} placeholder="可选"/>',
    "<checkbox checked={ok} onChange={setOk}>我已阅读</checkbox>",
    "</form>",
  ].join("\n");
  const html = renderToString(createElement(DilRenderer, { source, execution: "direct" }));
  assert.match(html, /<form/);
  assert.match(html, /type="checkbox"/);
  assert.match(html, /我已阅读/);
  assert.match(html, /placeholder="可选"/);
});

test("surface-inverted maps to the primary fill, tertiary/subtle to muted steps", () => {
  const source = [
    '<box background="surface-tertiary" height="5px" radius="full" clip>',
    '<box background="surface-inverted" width="33%" height="100%" radius="full"/>',
    "</box>",
    '<text color="tertiary">三级文字</text>',
    '<text color="subtle">更弱文字</text>',
  ].join("\n");
  const html = renderToString(createElement(DilRenderer, { source, execution: "direct" }));
  assert.match(html, /bg-primary/);
  assert.match(html, /text-muted-foreground\/80/);
  assert.match(html, /text-muted-foreground\/60/);
});

test("a multi-field form gets a submit path: buttons inside a form are submit buttons", () => {
  const source = [
    '{@body const [title, setTitle] = DIL.useState("")}',
    '{@body const [note, setNote] = DIL.useState("")}',
    '<form gap={2} onSubmit={() => setTitle("已提交")}>',
    '<input value={title} onChange={setTitle} placeholder="标题"/>',
    '<input value={note} onChange={setNote} placeholder="备注"/>',
    "<button block>提交</button>",
    "</form>",
  ].join("\n");
  const html = renderToString(createElement(DilRenderer, { source, execution: "direct" }));
  assert.match(html, /type="submit"/);
  // Outside a form the same button stays inert.
  const outside = renderToString(createElement(DilRenderer, { source: "<button>提交</button>", execution: "direct" }));
  assert.match(outside, /type="button"/);
});

test("Markdown headings preserve all six levels in the page outline", () => {
  const source = Array.from({ length: 6 }, (_, index) => `${"#".repeat(index + 1)} Section ${index + 1}`).join("\n\n");
  for (const isStreaming of [true, false]) {
    const html = renderToString(createElement(DilRenderer, { source, isStreaming, execution: "direct" }));
    for (let level = 1; level <= 6; level++) {
      assert.match(html, new RegExp(`<h${level}[^>]*>Section ${level}</h${level}>`));
    }
  }
});

test("authored and fenced code reach the host code-block renderer", () => {
  const blocks: Array<{ code: string; language?: string }> = [];
  const html = renderToString(
    createElement(DilRenderer, {
      source: '```mermaid\nflowchart LR\n  A --> B\n```\n\n<CodeBlock language="txt">\nhello\n</CodeBlock>',
      execution: "direct",
      components: {
        CodeBlock: ({ code, language }) => {
          blocks.push({ code, language });
          return createElement("pre", null, code);
        },
      },
    }),
  );
  assert.deepEqual(blocks, [
    { code: "flowchart LR\n  A --> B", language: "mermaid" },
    { code: "hello", language: "txt" },
  ]);
  assert.match(html, /<pre>hello<\/pre>/);
});

test("Markdown relative links remain clickable in the card", () => {
  const source = "[Guide](./guide) and [Section](#section)";
  const html = renderToString(createElement(DilRenderer, { source, execution: "direct" }));
  assert.match(html, /href="\.\/guide"/);
  assert.match(html, /href="#section"/);
});

test("the root and primitives expose rendered-output observability hooks", () => {
  const source = [
    "<box border padding={2}><row gap={1}><col><text>inside</text></col></row></box>",
    "<grid columns={2}><grid-item><text>cell</text></grid-item></grid>",
    '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>',
  ].join("\n");
  const html = renderToString(createElement(DilRenderer, { source, execution: "direct" }));
  assert.match(html, /data-dil-ready="true"/);
  assert.match(html, /data-dil-layout="box"/);
  assert.match(html, /data-dil-layout="row"/);
  assert.match(html, /data-dil-layout="col"/);
  assert.match(html, /data-dil-layout="grid"/);
  assert.match(html, /data-dil-svg=""/);
});

test("radio inputs keep string and numeric DIL values in the DOM", () => {
  const source = [
    "<radio-group value={0} onChange={() => undefined}>",
    "<radio value={0}>Zero</radio>",
    '<radio value="B">B</radio>',
    "</radio-group>",
  ].join("\n");
  const html = renderToString(createElement(DilRenderer, { source, execution: "direct" }));
  assert.match(html, /type="radio"[^>]*value="0"/);
  assert.match(html, /type="radio"[^>]*value="B"/);
});

test("hosts can customize text, inline code and Markdown links independently", () => {
  const source = "See **file.ts** and `file.ts` and [**file.ts**](file.ts) or [docs](https://example.org).";
  const html = renderToString(
    createElement(DilRenderer, {
      source,
      execution: "direct",
      components: {
        TextNode: ({ value }) => createElement("mark", null, value),
        InlineCode: ({ code }) => createElement("kbd", null, code),
        Link: ({ url, children, fallback }) =>
          url === "file.ts" ? createElement("button", { type: "button" }, children) : fallback,
      },
    }),
  );
  assert.match(html, /<mark>file.ts<\/mark>/);
  assert.match(html, /<kbd>file.ts<\/kbd>/);
  assert.match(html, /<button type="button">.*file\.ts.*<\/button>/);
  assert.equal(html.match(/<mark>file.ts/g)?.length, 1);
  assert.match(html, /href="https:\/\/example.org/);
});

test("text overrides leave SVG and controls intact", () => {
  const source = '<box><svg viewBox="0 0 20 20"><text x="1" y="10">Label</text></svg><button>Click</button></box>';
  const html = renderToString(
    createElement(DilRenderer, {
      source,
      execution: "direct",
      components: { TextNode: ({ value }) => createElement("mark", null, value) },
    }),
  );
  assert.match(html, />Label<\/text>/);
  assert.match(html, />Click</);
  assert.doesNotMatch(html, /<mark>/);
});
