# OpenDIL

[![Coverage Status](https://coveralls.io/repos/github/kkkiio/opendil/badge.svg?branch=main)](https://coveralls.io/github/kkkiio/opendil?branch=main)

Open-source reference implementation, [formal specification](./spec/), and public corpus for **DIL (Dynamic Interface Language)** — a streaming-first **Markdown dialect** for agent-generated visual explanations and interactive UI: prose stays Markdown, while JSX-like component tags and template directives carry the UI.

[Live examples and benchmark results](https://kkkiio.github.io/opendil/)

## OpenDIL in action

[Pi Web UI](https://github.com/kkkiio/pi-web-ui) brings interactive explanations into a coding agent’s chat. Here you can switch cache strategies and see how each one serves and refreshes a page.

![Pi Web UI showing a cache strategy selector and a diagram of the page refresh flow](docs/images/pi-web-ui-example.png)

## Packages

| Package                                  | Description                                                                                   | Environment               |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------- |
| [`@kkkiio/dil-core`](./packages/core)       | Parser, compiler, render-tree protocol, and system prompt for DIL.                            | Node.js, Edge, Browser    |
| [`@kkkiio/dil-runtime`](./packages/runtime) | Framework-agnostic execution runtime for DIL — isolated sandbox or synchronous direct engine. | Browser / Node            |
| [`@kkkiio/dil-react`](./packages/react)     | React renderer and default primitive catalog for DIL.                                         | React 18 / 19 (SSR / SSG) |

## Example DIL Snippet

```dil
{@body const [revealed, setRevealed] = DIL.useState(false)}

<box border radius="xl" padding={3} gap={2}>
  <row align="center" justify="between">
    <title>Quick Check</title>
    <badge color="info">Interactive</badge>
  </row>
  <text color="secondary">What does `compileDil()` emit?</text>
  <button color="primary" onClick={() => setRevealed(!revealed)}>
    {revealed ? "Hide answer" : "Reveal answer"}
  </button>
  {#if revealed}
    <box background="surface-secondary" radius="md" padding={2}>
      <text>A serializable artifact containing executable JavaScript and its constant table.</text>
    </box>
  {/if}
</box>
```

## Quick Start

### 1. Render DIL in React

```tsx
import { DilRenderer, DilHostContext } from "@kkkiio/dil-react";

export function AssistantMessage({
  source,
  isStreaming,
}: {
  source: string;
  isStreaming: boolean;
}) {
  return (
    <DilHostContext.Provider
      value={{
        busy: isStreaming,
        issueNewTurn: (prompt) => sendUserMessage(prompt),
      }}
    >
      <DilRenderer source={source} isStreaming={isStreaming} />
    </DilHostContext.Provider>
  );
}
```

Customize host design-system primitives (e.g. shadcn/ui `Button`/`Textarea`, Shiki `CodeBlock`, Mermaid, or custom fallback Markdown) via `components`:

```tsx
<DilRenderer
  source={source}
  isStreaming={isStreaming}
  components={{
    TextNode: ({ value }) => <FileReferences text={value} />,
    InlineCode: ({ code }) => <FileReferences text={code} />,
    Link: ({ url, children, fallback }) =>
      isLocalFile(url) ? <FilePreview path={url}>{children}</FilePreview> : fallback,
    Button: MyButton,
    Textarea: MyTextarea,
    CodeBlock: MyShikiCodeBlock,
    Mermaid: MyMermaidDiagram,
    FallbackMarkdown: ({ markdown }) => <MyMarkdown>{markdown}</MyMarkdown>,
  }}
/>
```

### 2. Parse & Compile Anywhere (Node / Edge / Browser)

```ts
import { compileDil, createCompileSession, parseDocument } from "@kkkiio/dil-core";

const { code, constants, fallbackMarkdown } = compileDil(parseDocument(source));

const session = createCompileSession(); // One session per streamed message.
const first = session.compile("Preparing the inventory…");
const next = session.compile("Preparing the inventory…\n\n<text>Cable ready.</text>");
```

### 3. Bake DIL into a Static Site (trusted sources)

For DIL you author and trust, use `execution="direct"`; it skips the sandbox iframe and lets
static-site generation resolve the program at build time:

```tsx
<DilRenderer source={dilExample} execution="direct" />
```

The [live site](https://kkkiio.github.io/opendil/) is a complete example: it is built with
Astro from [`site/`](./site), and [`DilCard.tsx`](./site/src/components/DilCard.tsx) uses this mode.
Persist interactive state across reloads by storing `onViewStateChange` snapshots and passing
them back as `viewState`.
