/**
 * Pi agent runner: runs a real Pi agent session with coding tools (`read`,
 * `bash`, `edit`, `write`), high reasoning effort by default, and an optional
 * `--network=none` Docker repo sandbox when a case specifies `projectRepo`.
 */

import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { InMemoryCredentialStore } from "@earendil-works/pi-ai";
import { getCurrentSystemPrompt } from "@earendil-works/pi-ai/utils/transcript";
import {
  createAgentSessionFromServices,
  createAgentSessionServices,
  type InlineExtension,
  ModelRuntime,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import { startRepoSandbox } from "./container.ts";
import type { BenchmarkRunner, RunnerResult } from "./types.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const BENCH_ROOT = join(HERE, "..", "..");
const REPO_ROOT = join(BENCH_ROOT, "..");
const TRAJECTORIES_DIR = join(BENCH_ROOT, "trajectories");
const OPENCODE_GO_MODELS_URL = "https://opencode.ai/inference/go/openai/v1/models";

/** Providers whose credential variable is not just `<PROVIDER>_API_KEY`. */
const PROVIDER_ENV_NAMES: Record<string, readonly string[]> = {
  anthropic: ["ANTHROPIC_API_KEY", "ANTHROPIC_OAUTH_TOKEN", "ANTHROPIC_AUTH_TOKEN"],
  "cloudflare-ai-gateway": ["CLOUDFLARE_API_KEY"],
  "cloudflare-workers-ai": ["CLOUDFLARE_API_KEY"],
  "github-copilot": ["COPILOT_GITHUB_TOKEN"],
  google: ["GEMINI_API_KEY"],
  "google-vertex": ["GOOGLE_CLOUD_API_KEY"],
  huggingface: ["HF_TOKEN"],
  "moonshotai-cn": ["MOONSHOT_API_KEY"],
  "opencode-go": ["OPENCODE_API_KEY"],
  "qwen-token-plan-individual": ["QWEN_TOKEN_PLAN_API_KEY"],
  "qwen-token-plan-individual-cn": ["QWEN_TOKEN_PLAN_CN_API_KEY"],
  "vercel-ai-gateway": ["AI_GATEWAY_API_KEY"],
};

function envNames(provider: string): readonly string[] {
  const generic = `${provider.toUpperCase().replaceAll("-", "_")}_API_KEY`;
  return [...new Set([...(PROVIDER_ENV_NAMES[provider] ?? []), generic])];
}

/** Environment -> repo `.env`. */
export function apiKeyFor(provider: string): string {
  const names = envNames(provider);
  for (const name of names) {
    if (process.env[name]) return process.env[name] as string;
  }

  const dotenv = join(REPO_ROOT, ".env");
  if (existsSync(dotenv)) {
    const entries = new Map<string, string>();
    for (const line of readFileSync(dotenv, "utf8").split("\n")) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (match) entries.set(match[1], match[2].replace(/^["']|["']$/g, ""));
    }
    for (const name of names) {
      const value = entries.get(name);
      if (value) return value;
    }
  }

  throw new Error(`No ${names.join(" / ")}: set it in env or add it to .env`);
}

/** Resolve the provider catalog's canonical snapshot id, e.g. `deepseek/deepseek-v4.1-flash-1214`. */
export async function canonicalModelId(provider: string, modelId: string, apiKey: string): Promise<string> {
  if (provider !== "opencode-go") return `${provider}/${modelId}`;
  const response = await fetch(OPENCODE_GO_MODELS_URL, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      accept: "application/json",
      "User-Agent": "opendil-benchmark",
    },
  });
  if (!response.ok) throw new Error(`opencode-go model catalog request failed: ${response.status}`);
  const payload = (await response.json()) as { readonly data?: readonly Record<string, unknown>[] };
  const entry = Array.isArray(payload.data) ? payload.data.find((candidate) => candidate.id === modelId) : undefined;
  if (!entry) throw new Error(`opencode-go model catalog has no entry for ${modelId}`);
  if (typeof entry.canonical_id !== "string" || !entry.canonical_id.trim()) {
    throw new Error(`opencode-go model ${modelId} has no canonical_id`);
  }
  return entry.canonical_id;
}

export type EvalThinkingLevel = NonNullable<Parameters<typeof createAgentSessionFromServices>[0]["thinkingLevel"]>;

export interface PiAgentRunnerOptions {
  readonly provider: string;
  readonly model: string;
  readonly dilPrompt: string;
  readonly cwd?: string;
  readonly tools?: readonly string[];
  readonly thinkingLevel?: EvalThinkingLevel;
}

export async function createPiAgentRunner(options: PiAgentRunnerOptions): Promise<BenchmarkRunner> {
  const credentials = new InMemoryCredentialStore();
  const key = apiKeyFor(options.provider);
  await credentials.modify(options.provider, async () => ({ type: "api_key", key }));

  const modelRuntime = await ModelRuntime.create({ credentials, modelsPath: null });
  const model = modelRuntime.getModel(options.provider, options.model);
  if (!model) {
    const available = modelRuntime
      .getModels(options.provider)
      .map((candidate) => candidate.id)
      .join(", ");
    throw new Error(`Unknown model ${options.provider}/${options.model}. Available: ${available}`);
  }

  const tools = options.tools ?? ["read", "bash", "edit", "write"];
  const thinkingLevel =
    options.thinkingLevel ?? (process.env.DIL_EVAL_THINKING as EvalThinkingLevel | undefined) ?? "high";
  const label = await canonicalModelId(model.provider, model.id, key);

  return {
    label,
    run: (prompt, runOptions) =>
      runPiSession(modelRuntime, model, prompt, {
        dilPrompt: options.dilPrompt,
        cwd: options.cwd,
        projectRepo: runOptions?.projectRepo,
        caseId: runOptions?.caseId,
        tools,
        thinkingLevel,
        modelSlug: label.replaceAll("/", "-").replaceAll(" ", "-"),
      }),
  };
}

type ResolvedModel = NonNullable<ReturnType<ModelRuntime["getModel"]>>;

async function runPiSession(
  modelRuntime: ModelRuntime,
  model: ResolvedModel,
  prompt: string,
  layout: {
    readonly dilPrompt: string;
    readonly cwd?: string;
    readonly projectRepo?: string;
    readonly caseId?: string;
    readonly tools: readonly string[];
    readonly thinkingLevel: EvalThinkingLevel;
    readonly modelSlug: string;
  },
): Promise<RunnerResult> {
  const root = await mkdtemp(join(tmpdir(), "opendil-pi-session-"));
  const agentDir = join(root, "agent");
  await mkdir(agentDir, { recursive: true });

  const sessionsDir = layout.caseId ? join(TRAJECTORIES_DIR, layout.modelSlug, layout.caseId) : join(root, "sessions");
  await mkdir(sessionsDir, { recursive: true });

  const sandbox = layout.projectRepo ? await startRepoSandbox(layout.projectRepo) : null;
  try {
    const workspace = sandbox?.workDir ?? layout.cwd ?? "/workspaces/";
    if (!sandbox && layout.cwd) await mkdir(workspace, { recursive: true });

    const extensionFactories: InlineExtension[] = [
      ...(sandbox ? [sandbox.extension] : []),
      {
        name: "opendil-prompt",
        hidden: true,
        factory: (pi) => {
          pi.on("before_agent_start", async (event) => {
            event.systemPromptOptions.sections.dil = layout.dilPrompt;
            event.systemPromptOptions.sections.docs = " ";
          });
        },
      },
    ];

    const services = await createAgentSessionServices({
      cwd: workspace,
      agentDir,
      modelRuntime,
      resourceLoaderOptions: {
        extensionFactories,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        noContextFiles: true,
      },
    });

    const sessionManager = SessionManager.create(workspace, sessionsDir);
    const trajectoryFile = layout.caseId ? sessionManager.getSessionFile() : undefined;
    const { session } = await createAgentSessionFromServices({
      services,
      sessionManager,
      model,
      thinkingLevel: layout.thinkingLevel,
      ...(sandbox && layout.tools.length > 0 ? { tools: [...layout.tools] } : { noTools: "all" as const }),
    });

    try {
      await session.prompt(prompt);
      const text = session.getLastAssistantText() ?? "";
      const systemPrompt = getCurrentSystemPrompt(session.messages);
      const trace = extractAssistantTrace(session.messages);
      if (!text && trace.lastAssistantError) {
        throw new Error(trace.lastAssistantError);
      }
      return {
        text,
        systemPrompt,
        toolCallCount: trace.toolCallCount,
        toolNames: trace.toolNames,
        assistantTurns: trace.assistantTurns,
        ...(trajectoryFile ? { trajectoryFile } : {}),
      };
    } finally {
      session.dispose();
    }
  } finally {
    await sandbox?.dispose();
    await rm(root, { recursive: true, force: true }).catch(() => undefined);
  }
}

function extractAssistantTrace(messages: readonly { readonly role: string }[]): {
  readonly toolCallCount: number;
  readonly toolNames: readonly string[];
  readonly assistantTurns: number;
  readonly lastAssistantError?: string;
} {
  let assistantTurns = 0;
  let toolCallCount = 0;
  const seenTools = new Set<string>();
  let lastAssistantError: string | undefined;

  for (const message of messages) {
    if (message.role !== "assistant") continue;
    assistantTurns += 1;

    const assistant = message as {
      readonly stopReason?: string;
      readonly errorMessage?: string;
      readonly content?: readonly { readonly type?: string; readonly name?: string }[];
    };
    lastAssistantError = assistant.stopReason === "error" ? assistant.errorMessage : undefined;

    if (!Array.isArray(assistant.content)) continue;
    for (const block of assistant.content) {
      if (block.type === "toolCall") {
        toolCallCount += 1;
        if (typeof block.name === "string") seenTools.add(block.name);
      }
    }
  }

  return {
    toolCallCount,
    toolNames: [...seenTools],
    assistantTurns,
    lastAssistantError,
  };
}
