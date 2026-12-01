{@body const [window,setWindow] = DIL.useState("5m")}
{@body const exposure = 12840}
{@body const ctr = 4.8}
{@body const samples = 1204}

<box border radius="lg" padding={3} gap={3}>
  <row align="center" justify="between">
    <text weight="medium">This week's experiment</text>
    <badge color="success">Running</badge>
  </row>
  <grid columns={3} gap={2}>
    <grid-item><box background="surface-secondary" padding={2} gap={1}>
      <caption>Impressions</caption>
      <title size="lg">{exposure}</title>
    </box></grid-item>
    <grid-item><box background="surface-secondary" padding={2} gap={1}>
      <caption>CTR</caption>
      <title size="lg">{ctr}%</title>
    </box></grid-item>
    <grid-item><box background="surface-secondary" padding={2} gap={1}>
      <caption>Samples</caption>
      <title size="lg">{samples}</title>
    </box></grid-item>
  </grid>
  <row align="center" gap={2}>
    <icon name="clock" color="tertiary"/>
    <text size="xs" color="secondary">Window {window}</text>
    <button onClick={() => setWindow(window === "5m" ? "1h" : "5m")}>Toggle</button>
  </row>
</box>
