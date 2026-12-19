import {
  type ButtonHTMLAttributes,
  type ComponentType,
  createContext,
  type ReactNode,
  type TextareaHTMLAttributes,
  useContext,
} from "react";

export interface DilButtonComponentProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly size?: "sm" | "default" | "lg";
  readonly variant?: "default" | "outline";
}

export interface DilCodeBlockComponentProps {
  readonly code: string;
  readonly language?: string;
}

export interface DilMermaidComponentProps {
  readonly code: string;
}

/** A plain text fragment outside code, links, SVG and interactive controls. */
export interface DilTextNodeProps {
  readonly value: string;
}

/** The literal text inside the renderer's inline code styling. */
export interface DilInlineCodeProps {
  readonly code: string;
}

/** A Markdown link. Return fallback to keep the default destination handling. */
export interface DilLinkProps {
  readonly url: string;
  readonly children: ReactNode;
  readonly fallback: ReactNode;
}

export interface DilFallbackMarkdownProps {
  readonly markdown: string;
}

/**
 * Optional host UI overrides so design systems (e.g. shadcn/ui, MUI, Shiki, Mermaid)
 * can plug into `<DilRenderer components={...} />` without forking the renderer.
 */
export interface DilComponents {
  readonly TextNode?: ComponentType<DilTextNodeProps>;
  readonly InlineCode?: ComponentType<DilInlineCodeProps>;
  readonly Link?: ComponentType<DilLinkProps>;
  readonly Button?: ComponentType<DilButtonComponentProps>;
  readonly Textarea?: ComponentType<TextareaHTMLAttributes<HTMLTextAreaElement>>;
  readonly Spinner?: ComponentType<{ readonly className?: string; readonly "aria-label"?: string }>;
  readonly CodeBlock?: ComponentType<DilCodeBlockComponentProps>;
  readonly Mermaid?: ComponentType<DilMermaidComponentProps>;
  readonly FallbackMarkdown?: ComponentType<DilFallbackMarkdownProps>;
}

export const DilComponentsContext = createContext<DilComponents>({});

export function useDilComponents(): DilComponents {
  return useContext(DilComponentsContext);
}

export type DilRenderFallback = (markdown: string) => ReactNode;
