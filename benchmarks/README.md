# OpenDIL Benchmarks

Does the model actually answer with DIL instead of a wall of prose?

Each case is a real Pi agent session carrying the shipped `<dil>` system prompt.
Cases live in [`src/cases.ts`](./src/cases.ts), checks in [`src/scoring.ts`](./src/scoring.ts).

Every answer is rendered through `@kkkiio/dil-react` in real Chromium before scoring: the scorer waits for `data-dil-ready`, reads the runtime error tally and browser page errors, measures labeled boxes, connections, direction, nesting, and color distinctions from the rendered DOM/SVG geometry, and drives quiz cards through real radio buttons and submit buttons. Checks have the same shape for a case whether the answer uses SVG or native DIL layout; SVG `textWithinBoxes`/`textReadability` are graded by an image-model judge on screenshots, and checks the judge cannot score are reported as unscored rather than silently passing or failing.

The browser harness needs Chromium once per machine:

```bash
pnpm exec playwright install chromium
```

## Run

```bash
pnpm bench                                            # live, DeepSeek, DIL prompt
pnpm bench -- --provider opencode-go --model glm-5.3
pnpm bench -- --runs 3                                # sample variance
pnpm bench -- states                                  # selected cases only
pnpm bench -- --dry                                   # score the committed recordings, no key
pnpm bench -- --record                                # refresh the recordings from a live run

# Offline scorer self-test (no API key or Docker required)
pnpm --filter @kkkiio/dil-benchmarks test
```

- Credentials resolve in order: environment variable (`<PROVIDER>_API_KEY` or a provider-specific variable), then repo `.env`.
- Cases with `projectRepo` run inside a `--network=none` Docker sandbox checkout.
- Live runs judge SVG screenshots with the provider's image-capable `glm-5.3-flash`; `--dry` passes a null judge, so those checks are unscored.
- A run prints a score table and writes `reports/<canonical-id>.json` (for example `reports/deepseek-deepseek-v4.1-flash-1214.json`); `report.json` points at the latest run. `--dry` never touches these files.
- Providers that expose `canonical_id` (opencode-go) use that snapshot identifier for the report, filename, and trajectory directory instead of the floating model id.
