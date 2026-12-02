/**
 * Hand-written "ideal" answers, one per case.
 *
 * They exist so the scorer can be tested without a model: each answer must pass every
 * check of its case, which keeps the checks both satisfiable and discriminating. They
 * also read as examples of the shape each prompt is asking for.
 */

export const IDEAL_ANSWERS: Record<string, string> = {
  states: `<col gap={2}>
  {#each [
    ["Untracked", "Staged", "git add"],
    ["Modified", "Staged", "git add"],
    ["Staged", "Committed", "git commit"],
    ["Committed", "Pushed", "git push"]
  ] as step}
    <row gap={2} align="center">
      <box border padding={1} width="120px"><text>{step[0]}</text></box>
      <icon name="arrow-right"/>
      <box border padding={1} width="120px"><text>{step[1]}</text></box>
      <code>{step[2]}</code>
    </row>
  {/each}
</col>`,
  quiz: `{@body const [first, setFirst] = DIL.useState("")}
{@body const [second, setSecond] = DIL.useState("")}
<box border padding={3} gap={3}>
  <title>Introductory Database Transaction Quiz</title>
  <text>1. A transfer debits and credits accounts in the same transaction. When the credit fails, the debit is rolled back. Which ACID property does this demonstrate?</text>
  <radio-group value={first} onChange={setFirst}>
    <radio value="A">A. Atomicity</radio>
    <radio value="B">B. Isolation</radio>
    <radio value="C">C. Durability</radio>
  </radio-group>
  <text>2. The database crashes after confirming that an order transaction committed successfully, yet the order is still visible after restart. Which ACID property does this demonstrate?</text>
  <radio-group value={second} onChange={setSecond}>
    <radio value="A">A. Isolation</radio>
    <radio value="B">B. Durability</radio>
    <radio value="C">C. Atomicity</radio>
  </radio-group>
  {#if first && second}
    <button onClick={() => GenUI.issueNewTurn("Please grade the database transaction quiz. Question 1: " + first + "; Question 2: " + second)}>Submit answers</button>
  {/if}
</box>`,
  "codemode-sandbox": `<box border padding={2}>
  <badge>Host process</badge>
  <row gap={2}>
    <box border padding={2}><text>Model code in the isolated environment</text></box>
    <icon name="arrow-right"/>
    <box background="surface-secondary" padding={2}><text>Tool calls forwarded by the host</text></box>
  </row>
</box>`,
  "pi-system-prompt-construct": `<row gap={0}>
  <box width="60%" padding={2} background="#dbeafe"><text>Built-in instructions and tool definitions 60%</text></box>
  <box width="40%" padding={2} background="#fce7f3"><text>Project and skill context 40%</text></box>
</row>`,
};
