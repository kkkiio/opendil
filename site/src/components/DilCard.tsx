import { DilHostContext, DilRenderer } from "@kkkiio/dil-react";
import { useMemo, useState } from "react";

/**
 * DilRenderer binding for the showcase cards. The examples corpus is reviewed content,
 * so the program runs directly; `issueNewTurn` submissions are echoed below the card.
 */
export function DilCard({ source }: { source: string }) {
  const [sentPrompt, setSentPrompt] = useState<string | null>(null);
  const host = useMemo(
    () => ({
      busy: false,
      issueNewTurn(prompt: string) {
        setSentPrompt(prompt);
      },
    }),
    [],
  );

  return (
    <DilHostContext.Provider value={host}>
      <DilRenderer source={source} execution="direct" />
      {sentPrompt !== null && (
        <div className="mt-3 rounded-md border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">发送给 Agent：</span>
          {sentPrompt}
        </div>
      )}
    </DilHostContext.Provider>
  );
}

export default DilCard;
