路由表同时匹配多条时，内核选**最长前缀**的那条。考一下：

{@body const [choice,setChoice] = DIL.useState("B")}
{@body const [revealed,setRevealed] = DIL.useState(false)}
<box border radius="xl" padding={3} gap={3}>
  **路由表如下，发往 `10.20.30.40` 的包走哪条？**

  ```text
  192.168.1.0/24 dev eth0
  10.0.0.0/8 via 192.168.1.2 dev eth0
  default via 192.168.1.1 dev eth0
  ```

  <radio-group direction="col" value={choice} onChange={v=>{setChoice(v);setRevealed(false)}}>
    <radio value="A">A. `192.168.1.0/24`</radio>
    <radio value="B">B. `10.0.0.0/8 via 192.168.1.2`</radio>
    <radio value="C">C. `default`</radio>
  </radio-group>
  <button block onClick={()=>setRevealed(true)}>检查答案</button>
  {#if revealed}
    <box background="surface-secondary" radius="lg" padding={3} gap={2}>
      <row align="center" gap={2}>
        <icon name={choice==="B"?"check-circle":"info"} color={choice==="B"?"success":"secondary"}/>
        **{choice==="B"?"回答正确！":"正确答案是 B"}**
      </row>
      `10.20.30.40` 同时匹配 `/8` 和默认路由 `/0`，`/8` 前缀更长所以选 B。
    </box>
  {/if}
</box>
