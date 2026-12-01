import type { Locator, Page } from "@playwright/test";

interface AnswerChoice {
  readonly index: number;
  readonly label: string;
  readonly value: string;
}

export interface QuizEvidence {
  readonly groups: readonly (readonly AnswerChoice[])[];
  readonly independent: boolean;
}

/** Inspect the usable native radio groups in the rendered answer. */
export async function quizEvidence(root: Locator): Promise<QuizEvidence> {
  return root.getByRole("radiogroup").evaluateAll((elements) => {
    const names = new Set<string>();
    let independent = true;
    const groups = elements.map((element) => {
      const options = [...element.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter(
        (radio) => radio.closest('[role="radiogroup"]') === element,
      );
      const name = options[0]?.name;
      if (!name || names.has(name) || options.some((radio) => radio.name !== name)) independent = false;
      if (name) names.add(name);
      return options.flatMap((radio, index) => {
        const label = radio.labels?.[0]?.innerText.trim() ?? "";
        if (radio.disabled || !radio.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !label)
          return [];
        return [{ index, label, value: radio.value }];
      });
    });
    return { groups, independent };
  });
}

/** Submit the quiz once per question plus a baseline, changing one selection at a time, and verify each change reaches the host. The message format is irrelevant: only sensitivity to the selections is checked. */
export async function checkSubmission(
  page: Page,
  root: Locator,
  quiz: QuizEvidence,
  count: number,
): Promise<string | null> {
  if (
    quiz.groups.length !== count ||
    !quiz.independent ||
    quiz.groups.some((options) => new Set(options.map(({ label, value }) => (value === "on" ? label : value))).size < 2)
  ) {
    return "Each question must have at least two choices and accept answers independently.";
  }

  const groups = root.getByRole("radiogroup");
  const submit = root
    .locator('button[data-dil-action="issueNewTurn"]:visible, form button[type="submit"]:visible')
    .first();
  const selection = quiz.groups.map((options, index) => (index + 1) % options.length);
  try {
    let message = "";
    for (let round = -1; round < count; round++) {
      if (round >= 0) {
        selection[round] = (selection[round] + 1) % quiz.groups[round].length;
      }
      const previous = await page.evaluate(() => window.dilSubmittedPrompts.length);
      for (const [index, choice] of selection.entries()) {
        await groups.nth(index).locator('input[type="radio"]').nth(choice).check({ timeout: 2_500 });
      }
      await submit.click({ timeout: 3_000 });
      await page.waitForFunction((offset) => window.dilSubmittedPrompts.length > offset, previous, { timeout: 3_000 });
      const current: string = await page.evaluate((offset) => window.dilSubmittedPrompts[offset], previous);
      if (round >= 0 && current === message) {
        return `The submission did not change after the answer to question ${round + 1} changed.`;
      }
      message = current;
    }
  } catch (error) {
    if (
      !(error instanceof Error) ||
      (error.name !== "TimeoutError" && !error.message.includes("did not change its checked state"))
    )
      throw error;
    return "The browser could not finish selecting and submitting the answers.";
  }
  return null;
}
