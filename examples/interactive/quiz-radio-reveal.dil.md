When several routes match, the kernel picks the **longest prefix**. Quick check:

{@body const [choice,setChoice] = DIL.useState("B")}
{@body const [revealed,setRevealed] = DIL.useState(false)}
<box border radius="xl" padding={3} gap={3}>
  **Given this routing table, which route does a packet to `10.20.30.40` take?**

  <CodeBlock language="text">192.168.1.0/24 dev eth0
10.0.0.0/8 via 192.168.1.2 dev eth0
default via 192.168.1.1 dev eth0</CodeBlock>

  <radio-group direction="col" value={choice} onChange={v=>{setChoice(v);setRevealed(false)}}>
    <radio value="A">A. `192.168.1.0/24`</radio>
    <radio value="B">B. `10.0.0.0/8 via 192.168.1.2`</radio>
    <radio value="C">C. `default`</radio>
  </radio-group>
  <button block onClick={()=>setRevealed(true)}>Check answer</button>
  {#if revealed}
    <box background="surface-secondary" radius="lg" padding={3} gap={2}>
      <row align="center" gap={2}>
        <icon name={choice==="B"?"check-circle":"info"} color={choice==="B"?"success":"secondary"}/>
        **{choice==="B"?"Correct!":"The correct answer is B"}**
      </row>
      `10.20.30.40` matches both `10.0.0.0/8` and the default route `/0`; `/8` is the longer prefix, so B wins.
    </box>
  {/if}
</box>
