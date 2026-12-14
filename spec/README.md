# DIL language specification

[grammar.js](grammar.js) and its [lexical rules](src/scanner.c) define the
structure of a complete DIL document. The [syntax corpus](test/corpus/dil.txt)
pairs examples with expected syntax trees and marks malformed input with
`:error`. Use the reference parser from the repository root with Node 22.19+,
pnpm 10 and a C compiler.

```sh
pnpm install
pnpm --dir spec test
pnpm --dir spec exec tree-sitter parse ../examples/interactive/control-flow.dil.md
```

A clean structural parse has no `ERROR` or `MISSING` nodes. Embedded JavaScript
must also be valid in the indicated context. Parsing never executes it.

## Prose tiers

DIL uses a Markdown dialect. Document prose follows GitHub Flavored Markdown
with exceptions for layout indentation, raw HTML and DIL syntax. Indentation
does not start a code block. HTML markup outside the DIL vocabulary displays
as text. HTML comments disappear from prose, including SVG labels. Use a code
span, a fenced example or a raw text element to show a comment literally.
Inside an element, blank lines split paragraphs and
only inline formatting applies. For example, `# Cost` starts a heading at
document level and stays literal inside `<box>`. Control flow preserves the
surrounding tier. Whitespace around interpolations and inline elements is
significant.

A line beginning with `>` after optional spaces or tabs is quoted Markdown.
Use the marker on every quoted line. Markdown emphasis and links still work.
DIL tags, control flow, interpolation and math delimiters on that line stay
literal. For example, `> **Price** {amount}` displays **Price** followed by
`{amount}`.

An inline link protects its label and destination from DIL evaluation. This
also applies to a single-line `[label](target)` with spaces in the target,
even when Markdown displays it as plain text. For example, changing
`[value {n}](hello)` to `[value {n}](hello world)` never evaluates `n`.
Use `<Link url={url}>{label}</Link>` for dynamic values.

Use backslash escapes for literal braces and angle brackets. Code spans,
fenced examples, math and link destinations can contain DIL delimiters.
A code fence uses at least three backticks or tildes and closes on a line
with at least as many of the same marker. Display math uses `$$…$$` or
`\[…\]`. Inline math uses `$…$` or `\(…\)`. Use the parenthesized
form for ambiguous numeric or currency-like formulas.

## Elements and JavaScript

Tag names are case-sensitive and drawn from the [DIL vocabulary](../packages/core/src/vocabulary.ts).
Only tags available in source can open an element. A closing name must match
its opener. The bodies of `code`, `code-block` and `CodeBlock` are literal up to
the matching close. Use `&lt;` to include that closing sequence as text.
A bare attribute is true. Quote strings or wrap expressions in braces.

| Source | JavaScript context |
| --- | --- |
| `{price * count}` | One expression |
| `onClick={() => setCount(n => n + 1)}` | One expression, including arrow functions |
| `{@body const rows = [{n: 1}]}` | Statements |
| `{#if ready}…{:else if busy}…{:else}…{/if}` | One expression per condition |
| `{#each rows as {n}, i}…{/each}` | List expression, identifier or destructuring pattern, optional index identifier |

## Streaming recovery

A prefix can end inside any token. The following rules govern what readers see
while an answer arrives. Tree-sitter error nodes describe syntax damage only.

| Incomplete source | Streaming behavior |
| --- | --- |
| Opening tag or quoted attribute | Defer the element until the opening tag finishes. |
| Missing closing tag | Keep available children. Suppress empty unfinished containers. |
| Missing block close | End the block at its parent close or the end of input. |
| Unfinished body directive | Defer a partial line. Recover at a line boundary before the next directive or element. |
| Unfinished code or math fence | Keep its contents literal through the end of input. |
| Invalid expression or loop clause | Use a null value, false condition or empty list as appropriate. |
| Unknown tag | Report it and preserve the literal markup. |

## Conformance scope

The reference tree distinguishes block and inline prose and identifies DIL
boundaries. Full Markdown formatting, JavaScript validation, evaluation and
streaming presentation have separate contracts. In particular, nested Markdown
containers, reference definitions and ambiguous JavaScript slash tokens can
require more context than the structural grammar recognizes.

Run `pnpm test` to check the syntax corpus and compare complete examples and
fixtures against the TypeScript parser. The comparison uses normalized line
endings and UTF-16 source offsets. For incomplete documents, check the expected
diagnostics and visible recovery separately.
