import * as React from "react";
import { createRoot } from "react-dom/client";
import { DilHostContext, DilRenderer } from "@kkkiio/dil-react";
import { type DiagramEvidence, diagramEvidence } from "./diagram-evidence.ts";

window.dilSubmittedPrompts = [];

function EvalHost() {
  const [render, setRender] = React.useState<{ source: string; revision: number }>();
  window.renderDilForEval = (next) => {
    window.dilSubmittedPrompts = [];
    setRender((previous) => ({ source: next, revision: (previous?.revision ?? 0) + 1 }));
  };
  window.dilDiagramEvidence = (): DiagramEvidence => {
    const root = document.querySelector<HTMLElement>(".dil-root");
    if (!root) throw new Error("Missing DIL root");
    return diagramEvidence(root);
  };
  return (
    <DilHostContext.Provider
      value={{
        busy: false,
        issueNewTurn: (prompt) => {
          window.dilSubmittedPrompts.push(prompt);
        },
      }}
    >
      {render ? <DilRenderer key={render.revision} source={render.source} execution="sandbox" /> : null}
    </DilHostContext.Provider>
  );
}

const mount = document.getElementById("app");
if (!mount) throw new Error("Missing app root");
createRoot(mount).render(<EvalHost />);
