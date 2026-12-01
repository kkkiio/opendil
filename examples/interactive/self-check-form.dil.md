Test MIDI connectivity in the browser first, then tell me how it went:

{@body const [result,setResult] = DIL.useState("success")}
{@body const [details,setDetails] = DIL.useState("")}
<box border radius="xl" padding={3} gap={3}>
  <radio-group direction="col" value={result} onChange={setResult}>
    <radio value="success">It worked — I can see Note On / Note Off</radio>
    <radio value="nodevice">The browser supports MIDI, but the piano is not detected</radio>
    <radio value="nomessage">The device shows up, but playing produces no MIDI messages</radio>
    <radio value="other">Something else</radio>
  </radio-group>
  <box gap={1}>
    <label>Additional details (optional)</label>
    <textarea rows={2} value={details} onChange={setDetails} placeholder="e.g. the device list shows USB MIDI, but keys produce no messages…"/>
  </box>
  <button block onClick={()=>GenUI.issueNewTurn(`MIDI web test result: ${({success:"success — Note On / Note Off visible",nodevice:"browser supports MIDI but the piano is not detected",nomessage:"device detected but no MIDI messages",other:"something else"})[result]}. Details: ${details || "none"}. What should I try next?`)}>Submit test result <icon name="arrow-right" inline/></button>
</box>
