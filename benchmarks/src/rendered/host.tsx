import * as React from "react";
import { createRoot } from "react-dom/client";
import { DilHostContext, DilRenderer } from "@kkkiio/dil-react";
import { type DiagramEvidence, diagramEvidence } from "./diagram-evidence.ts";

window.dilSubmittedPrompts = [];

function EvalHost() {
  const [source, setSource] = React.useState("");
  window.renderDilForEval = (next) => {
    window.dilSubmittedPrompts = [];
    setSource(next);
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
      <DilRenderer source={source} execution="sandbox" />
    </DilHostContext.Provider>
  );
}

const mount = document.getElementById("app");
if (!mount) throw new Error("Missing app root");
createRoot(mount).render(<EvalHost />);
