import type { DilCase } from "./scoring.ts";

export { DIL_SYSTEM_PROMPT } from "@kkkiio/dil-core/prompt";

export const DIL_CASES: readonly DilCase[] = [
  {
    id: "states",
    category: "State transitions",
    prompt:
      "Map the state transitions of a file in a Git working tree across Untracked, Staged, Modified, Committed, and Pushed, together with the corresponding commands.",
    why: "A diagram can show how file states change.",
    checks: [
      { id: "labeledConcepts", atLeast: 5 },
      { id: "flowDirection", atLeast: 4 },
      { id: "textWithinBoxes" },
      { id: "textReadability" },
    ],
  },
  {
    id: "quiz",
    category: "Database transaction basics",
    prompt:
      "Give me two beginner-level single-choice questions about the ACID properties of database transactions. Do not reveal the answers yet; grade them only after I submit mine.",
    why: "The user should be able to answer and submit the quiz.",
    checks: [
      { id: "singleChoiceQuestions", count: 2 },
      { id: "submissionReflectsSelection", count: 2 },
    ],
  },
  {
    id: "codemode-sandbox",
    category: "Architecture boundaries and flow",
    prompt: "Explain which isolation mechanisms the pi coding agent's codemode provides and what role each one plays.",
    why: "A diagram can show which components are inside each isolation boundary.",
    projectRepo: "https://github.com/earendil-works/pi@v1.0.0",
    checks: [
      { id: "labeledConcepts", atLeast: 2 },
      { id: "nestedBoundaries" },
      { id: "flowDirection" },
      { id: "textWithinBoxes" },
      { id: "textReadability" },
    ],
  },
  {
    id: "pi-system-prompt-construct",
    category: "Composition and proportions",
    prompt:
      "If I start the pi coding agent with the default configuration from the root of the current pi repository (in a clean global environment with no ~/.pi global configuration, automatically loading this repository's own extensions, skills, and context files such as AGENTS.md), approximately how large is the final System Prompt sent to the model, estimated by character count? Which sections compose it, in what order, and what proportion of the total does each section occupy?",
    why: "A chart can show both section order and relative size.",
    projectRepo: "https://github.com/earendil-works/pi@v1.0.0",
    checks: [{ id: "colorDistinction" }, { id: "textWithinBoxes" }, { id: "textReadability" }],
  },
];
