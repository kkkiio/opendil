import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { decodeEntities } from "../packages/core/src/entities.ts";
import { parse } from "../packages/core/src/parser.ts";

function tree(source) {
  const output = execFileSync("tree-sitter", ["parse"], {
    input: source,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  const offsets = new Map();
  let utf16 = 0;
  let byte = 0;
  for (const character of source) {
    offsets.set(byte, utf16);
    byte += Buffer.byteLength(character);
    utf16 += character.length;
  }
  offsets.set(byte, utf16);
  const bytes = Buffer.from(source);
  const lines = [0];
  for (let i = 0; i < bytes.length; i++) if (bytes[i] === 10) lines.push(i + 1);
  const position = (line, col) => offsets.get(lines[line] + Number(col));
  const path = [];
  for (const line of output.trim().split("\n")) {
    const match = /^( *)\(([a-z_]+) \[(\d+), (\d+)\] - \[(\d+), (\d+)\]\)*$/.exec(line);
    assert.ok(match, line);
    const [, indent, type, row, col, endRow, endCol] = match;
    const pos = position(row, col);
    const end = position(endRow, endCol);
    const node = { type, pos, end, text: source.slice(pos, end), children: [] };
    const depth = indent.length / 2;
    if (depth) path[depth - 1].children.push(node);
    path[depth] = node;
  }
  assert.equal(path[0].type, "document");
  return path[0].children;
}

function stringValue(quoted) {
  const escapes = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", 0: "\0", "\n": "" };
  return quoted
    .slice(1, -1)
    .replace(
      /\\(?:u\{([\da-fA-F]{1,6})\}|u([\da-fA-F]{4})|x([\da-fA-F]{2})|([\s\S]))/g,
      (raw, braced, unicode, hex, single) => {
        if (single !== undefined) return escapes[single] ?? single;
        const code = Number.parseInt(braced ?? unicode ?? hex, 16);
        return code > 0x10ffff ? raw : String.fromCodePoint(code);
      },
    );
}

function attributes(nodes) {
  return nodes
    .filter((n) => n.type === "attribute")
    .map(({ children: [name, value] }) => {
      const key = name.text.trim();
      if (!value) return [key, "boolean", true, name.end - key.length];
      if (value.type === "string") return [key, "string", stringValue(value.text), value.pos];
      return [key, "expr", value.children[0].text.trim(), value.pos];
    });
}

function reference(nodes) {
  const result = [];
  for (const { type, pos, end, text, children } of nodes) {
    if (type === "comment") continue;
    switch (type) {
      case "element":
        result.push([
          "element",
          pos,
          end,
          children[0].text.slice(1),
          attributes(children),
          reference(children.slice(1).filter((n) => n.type !== "attribute" && n.type !== "close_tag")),
        ]);
        break;
      case "if_block": {
        const branches = [];
        let body = [];
        for (const child of children) {
          if (child.type === "expression" || child.type === "otherwise") {
            body = [];
            branches.push([child.type === "otherwise" ? null : child.text.trim(), body]);
          } else body.push(child);
        }
        result.push(["if", pos, branches.map(([cond, body]) => [cond, reference(body)])]);
        break;
      }
      case "each_block": {
        const index = children[2]?.type === "identifier" ? children[2].text : null;
        result.push([
          "each",
          pos,
          children[0].text.trim(),
          children[1].text,
          index,
          reference(children.slice(index ? 3 : 2)),
        ]);
        break;
      }
      case "interpolation":
      case "body_directive":
        result.push([type === "interpolation" ? "expr" : "stmt", pos, children[0].text.trim()]);
        break;
      case "raw_text":
        result.push(["raw", pos, decodeEntities(text)]);
        break;
      case "fence":
        result.push(["fence", pos, end, /^\s*[`~]/.test(text) ? "code" : "math"]);
        break;
      case "inline_math":
        result.push(["math", pos, end]);
        break;
      case "link":
      case "autolink":
      case "inline_code":
      case "quote":
      case "block_prose":
      case "inline_prose": {
        const previous = result.at(-1);
        if (previous?.[0] === "text" && previous[1] + previous[2].length === pos) previous[2] += text;
        else result.push(["text", pos, text]);
        break;
      }
      default:
        assert.fail(type);
    }
  }
  return result;
}

function production(nodes) {
  return nodes.map((n) => {
    const { type, pos } = n;
    switch (type) {
      case "element":
        if (n.synthetic) return [n.name, pos, n.end];
        assert.ok(n.closed);
        return [type, pos, n.end, n.name, n.attrs.map((a) => [a.name, a.kind, a.value, a.pos]), production(n.children)];
      case "text":
        return [n.raw ? "raw" : type, pos, n.value];
      case "expr":
      case "stmt":
        return [type, pos, n.code];
      case "if":
        return [type, pos, n.branches.map((b) => [b.cond, production(b.body)])];
      case "each":
        return [type, pos, n.list, n.item, n.index, production(n.body)];
      case "fence":
        assert.ok(n.closed);
        return [type, pos, n.end, n.kind];
      default:
        return assert.fail(type);
    }
  });
}

function compare(source) {
  const { nodes, diagnostics } = parse(source);
  assert.deepEqual(diagnostics, []);
  assert.deepEqual(production(nodes), reference(tree(source)));
}

for (const file of globSync(["../examples/**/*.dil.md", "../packages/core/src/__fixtures__/*.dil.md"])) {
  test(file, () => {
    const source = readFileSync(file, "utf8")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n");
    if (file.endsWith("/streaming-cut.dil.md")) {
      const result = spawnSync("tree-sitter", ["parse"], { input: source, encoding: "utf8" });
      assert.match(result.stdout, /ERROR|MISSING/);
      assert.ok(parse(source).diagnostics.length);
    } else compare(source);
  });
}

test("nested JavaScript, destructuring and branch boundaries", () =>
  compare(
    `{#each rows.filter(x => x.s !== " as ") as {s, a: [n]} , i}{#if n > 1}<button onClick={() => f(\`x\${{s}.s}\`)}>{n / 2}</button>{:else if s}{i}{:else}无{/if}{/each}`,
  ));
test("literal regions and source offsets", () =>
  compare(
    "🍇 $20$ [{x}](https://e.org) <https://example.org> <code>&lt;{x}</code><CodeBlock><box/></CodeBlock><code-block>{y}</code-block> `{x}` $a_{b}$ \\{z} {x /* } */ + /[}]/.test(s)}",
  ));

test("a backtick in the info string makes the opening run inline", () =>
  compare("```{#if x}``` {n}\n````<box> ` {x}````"));

test("quoted attribute escapes", () =>
  compare(String.raw`<text title="a\u00e9\n\t\x41\u{1f347}\u{ffffff}" value='can\'t\\\r\b\f\v\0'>Usage</text>`));

test("comments are ignored in document and element prose", () =>
  compare(
    "<!-- doc --><box>a<!-- note -->b</box><svg><g>{#if ok}{#each xs as x}a<!-- {x} -->b{/each}{/if}</g></svg><!-- end -->",
  ));

test("quotes and link-shaped spans protect DIL delimiters", () =>
  compare("> **hi** $x$ {n} <box/>\n\n[value {n}](hello world) [a](b {c}) {outside}"));
