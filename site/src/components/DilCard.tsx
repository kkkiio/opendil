import { DilHostContext, DilRenderer } from "@kkkiio/dil-react";
import { useMemo, useState } from "react";

/**
 * The blog's binding of DilRenderer: the DIL in these posts is authored content, so the
 * program runs directly — at build time for static cards, in the visitor's browser for
 * live ones. No sandbox is needed for trusted sources.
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
