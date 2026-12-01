import type { DiagramEvidence } from "./diagram-evidence.ts";

declare global {
  interface Window {
    renderDilForEval: (source: string) => void;
    dilDiagramEvidence: () => DiagramEvidence;
    dilSubmittedPrompts: string[];
  }
}
