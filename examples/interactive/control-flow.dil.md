{@body const [expanded,setExpanded] = DIL.useState(false)}
{@body const steps = [{name:"Parse",ms:12},{name:"Validate",ms:7},{name:"Persist",ms:5}]}

<box border radius="lg" padding={3} gap={2}>
  <list marker="number">
    {#each steps as step, i}
      <list-item>
        <row justify="between">
          <text>{step.name}</text>
          <text color="secondary" tabularNums>{step.ms} ms</text>
        </row>
      </list-item>
    {/each}
  </list>
  {#if expanded}
    <caption>{steps.length} steps, 24 ms total</caption>
  {:else}
    <button onClick={() => setExpanded(true)}>Show details</button>
  {/if}
</box>
