import { readFileSync } from "node:fs";
import path from "node:path";

type Tool = { name: string; target: string; failed?: boolean; duration?: number };
type Turn = { role: "user" | "assistant" | "answer"; text: string } | { role: "tools"; calls: Tool[] };

/** Read visible turns and tool summaries from a benchmark recording, falling back to the scored answer. */
export function conversation(file: string | undefined, answer: string): Turn[] {
  const fallback: Turn[] = [{ role: "answer", text: answer }];
  if (!file) return fallback;
  const root = path.resolve(process.cwd(), "../benchmarks/trajectories");
  const recording = path.resolve(process.cwd(), "..", file);
  if (!recording.startsWith(root + path.sep) || !recording.endsWith(".jsonl")) return fallback;
  const turns: Turn[] = [];
  const tools = new Map<string, Tool>();
  try {
    for (const line of readFileSync(recording, "utf8").split("\n")) {
      if (!line.trim()) continue;
      const { message } = JSON.parse(line);
      if (message?.role === "toolResult") {
        const call = tools.get(message.toolCallId);
        if (call) {
          call.failed = message.isError;
          call.duration = message.durationMs;
        }
        continue;
      }
      if (message?.role !== "user" && message?.role !== "assistant") continue;
      const parts = typeof message.content === "string" ? [{ type: "text", text: message.content }] : message.content;
      for (const part of parts) {
        if (part.type === "text" && part.text.trim()) {
          turns.push({ role: message.role, text: part.text });
        } else if (part.type === "toolCall") {
          const args = part.arguments ?? {};
          const target = args.path ? path.basename(args.path) : (args.command?.trim().split(/\s/)[0] ?? "");
          const call = { name: part.name, target };
          tools.set(part.id, call);
          const previous = turns.at(-1);
          if (previous?.role === "tools") previous.calls.push(call);
          else turns.push({ role: "tools", calls: [call] });
        }
      }
    }
  } catch {
    return fallback;
  }
  const last = turns.at(-1);
  if (last?.role === "assistant" && last.text.trim() === answer.trim()) turns.pop();
  turns.push(...fallback);
  return turns;
}
