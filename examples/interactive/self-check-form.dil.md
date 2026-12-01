先用网页测试 MIDI 连通性，再把结果告诉我：

{@body const [result,setResult] = DIL.useState("success")}
{@body const [details,setDetails] = DIL.useState("")}
<box border radius="xl" padding={3} gap={3}>
  <radio-group direction="col" value={result} onChange={setResult}>
    <radio value="success">成功了，能看到 Note On / Note Off</radio>
    <radio value="nodevice">浏览器支持 MIDI，但找不到钢琴设备</radio>
    <radio value="nomessage">看到了设备，但弹琴没有 MIDI 消息</radio>
    <radio value="other">其他情况</radio>
  </radio-group>
  <box gap={1}>
    <label>补充信息（可选）</label>
    <textarea rows={2} value={details} onChange={setDetails} placeholder="例如：设备列表显示 USB MIDI，但按键无反应……"/>
  </box>
  <button block onClick={()=>GenUI.issueNewTurn(`MIDI 网页测试结果：${({success:"成功，能看到 Note On / Note Off",nodevice:"找不到钢琴设备",nomessage:"有设备但没有 MIDI 消息",other:"其他情况"})[result]}。补充信息：${details || "无"}。请指导我下一步。`)}>提交测试结果 <icon name="arrow-right" inline/></button>
</box>
