# Codex Summary Edits

Last updated: 2026-05-04

This file summarizes the changes Codex made so future agents can resume without re-discovering the same context.

## 2026-05-04 Prompt-System Follow-Up Fixes

### 2026-05-04 Adaptive End-Project Conflict Closure

The `end_project` goal was correctly routed as `project closure`, but hostile closure cases still produced generic wrap-up copy:

```text
The project is now closed. I'll send over a completion summary and everything needed for handoff.
```

For client messages pushing extra changes before payment while refusing scope/milestone discussion, this missed the actual reason for ending the project.

Codex changes:

- `lib/end-project-signals.ts`
  - Added `analyzeEndProjectSignals(clientMessage)`.
  - Detects conflict-close cases involving:
    - extra/additional work pressure
    - pay-after/payment-after pressure
    - refusal to discuss scope, payment terms, or milestones
  - Added `buildEndProjectReply(tone, clientMessage)`.
  - Normal end-project fallback remains a clean wrap-up.
  - Conflict-close fallback now states that work cannot continue under those terms, closes the project at this stage, and sends completed work to date / handoff summary.
  - Added `endProjectReplyCoversSignals(reply, clientMessage)`.

- `lib/pipeline.ts`
  - `end_project` fallback now uses `buildEndProjectReply`, so fallbacks adapt to conflict-close pressure instead of always using generic closure copy.
  - Added deterministic conflict-close repair before LLM rewrite/regeneration. Known end-project conflict issues (`GOAL_CONFLICT`, `FRAGMENTATION`, `NO_NEXT_STEP`, etc.) now repair directly to adaptive closure copy with `stage: 'rewrite'`, avoiding fallback banners and extra pipeline spend.

- `lib/content-validator.ts`
  - `end_project` validation now allows limited `scope and payment terms` language only for conflict-close cases.
  - Still rejects invoice/balance/release/payment-collection language.
  - Generic closure copy now hard-fails with `GOAL_CONFLICT` when the original client message requires conflict closure.

- `lib/prompt-builder.ts`
  - Main `end_project` guidance now includes a conflict-close exception.
  - Rewrite prompts and strict regeneration prompts now include client-specific project-closure guidance.
  - Strict conflict closure tells the model not to write generic wrap-up copy and not to turn closure into payment collection.

- `tests/prompt-regressions.test.ts`
  - Added tests that:
    - reject generic `end_project` closure for the exact hostile extra-work/payment-after message
    - pass conflict-close copy
    - verify strict prompt conflict-close guidance
    - verify fallback adapts for conflict-close messages
    - verify normal end-project fallback remains a generic clean wrap-up
    - verify conflict-close end-project repairs deterministically without fallback or spending pipeline budget

Verification:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       93 passed (93)
```

### 2026-05-04 Dedicated-Goal Classification Override

A client message that mentioned payment after extra changes was selected with a dedicated close/refusal goal, but the raw classifier marked the situation as `payment`. That caused two problems:

- the UI `Situation` chip showed `payment` even though the selected goal was the user's explicit action
- `decline_politely` replies could drift into payment-first language like `work won't proceed until payment is received`

Codex changes:

- `lib/types.ts`
  - Added `GOAL_CONFLICT` to `ValidationIssue`.

- `lib/content-validator.ts`
  - `decline_politely` now hard-fails payment-first conditional language, including patterns like `once payment clears` and `work won't move forward until payment is received`.
  - Added `GOAL_CONFLICT` to the hard-fail list so selected-goal drift is never considered safe.

- `lib/prompt-builder.ts`
  - `decline_politely` system guidance now says not to turn a refusal into a payment-first condition when the client mentions paying after extra work.
  - Strict decline regeneration now forbids payment/payment-clears language.
  - Added rewrite guidance for `GOAL_CONFLICT`.

- `app/api/generate/route.ts`
  - Added `displayIssueForGoal`.
  - Before persistence/response, dedicated selected goals now override raw classifier labels for display:
    - `decline_politely` -> `decline`
    - `end_project` -> `project closure`
    - `deescalate_tension` -> `tension`
    - `ask_for_clarification` -> `clarification`
    - no-issue `set_expectations_clearly` -> `expectations`
  - Pipeline issue routing still uses `resolvePipelineIssue`, so dedicated goals continue ignoring raw classifier issue values.

- `tests/prompt-regressions.test.ts`
  - Added regression coverage for decline/payment goal drift.
  - Added prompt assertions that strict decline regeneration forbids payment-first replies.
  - Added display classification assertions proving selected dedicated goals override raw `payment` classification.

Verification:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       87 passed (87)
```

## 2026-05-03 Prompt-System Follow-Up Fixes

### Later 2026-05-03 De-Escalation Placeholder Guard

After the progress-frustration repair, `deescalate_tension` sometimes generated safe-looking but unusable template copy:

```text
Here's where things stand: [current stage], and the next step is [specific next action].
```

Codex changes:

- `lib/types.ts`
  - Added `PLACEHOLDER_TEXT` to `ValidationIssue`.

- `lib/content-validator.ts`
  - Added placeholder detection for bracketed/template text like `[current stage]`, `{next step}`, and `<placeholder>`.
  - Added `PLACEHOLDER_TEXT` to hard-fail issues so template placeholders are never considered safe to send.

- `lib/prompt-builder.ts`
  - Added `PLACEHOLDER_TEXT` rewrite guidance.
  - De-escalation progress-frustration guidance now says to commit to sending a status update when exact project details are unknown instead of filling placeholders.
  - Rewrite and strict regeneration prompts now forbid placeholders like `[current stage]`, `[next milestone]`, `[specific next action]`, and `[next checkpoint]`.

- `tests/prompt-regressions.test.ts`
  - Added regression coverage proving bracketed placeholders hard-fail.
  - Added prompt assertions that strict de-escalation regeneration forbids placeholders and commits to a status update when details are not available.

Verification:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       72 passed (72)
```

### Later 2026-05-03 De-Escalation Progress-Frustration Fix

After retesting `deescalate_tension`, outputs were safe but bland/evasive for this client message:

```text
I’m honestly getting frustrated. This is taking longer than expected, and I don’t understand why we’re not further along. I expected this to move faster.
```

The model kept asking the client to point to specific stalled areas even though the client had already identified the issue: slow progress / timeline frustration.

Codex changes:

- `lib/deescalation-signals.ts`
  - Added `analyzeDeescalationSignals(clientMessage)`.
  - Detects progress/timeline frustration patterns like:
    - `taking longer`
    - `longer than expected`
    - `not further along`
    - `move faster`
    - `progress`, `behind`, `slow`, `stalled`, `delayed`
  - Added `buildDeescalationReply(tone, clientMessage)`.
  - For progress frustration, fallback now offers a status reset:
    - where things stand
    - what is slowing / holding progress
    - what happens next
  - Added `deescalationReplyCoversSignals(reply, clientMessage)` so progress-frustration replies that ask for more specifics are rejected.

- `lib/pipeline.ts`
  - De-escalation fallback now uses `buildDeescalationReply` when the original client message is available.

- `lib/content-validator.ts`
  - For `deescalate_tension`, validation now uses `deescalationReplyCoversSignals`.
  - If the client already identified progress/timeline frustration, replies like `Point me to where things stalled` fail with `NO_NEXT_STEP`.
  - Status-reset replies pass.

- `lib/prompt-builder.ts`
  - Main system de-escalation guidance now says: if the client identified slow progress, delays, or timeline frustration, do not ask for more specifics; offer a status reset.
  - `buildRewritePrompt` now includes client-specific de-escalation guidance.
  - `buildStrictVariantPrompt` now includes client-specific de-escalation guidance and forbids asking for more specifics when the client already identified progress/timeline frustration.

- `tests/prompt-regressions.test.ts`
  - Added tests that:
    - reject asking for more specifics on progress frustration
    - pass a status-reset de-escalation reply
    - verify strict prompt guidance for progress frustration
    - verify de-escalation fallback adapts to progress frustration

Verification:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       70 passed (70)
```

### Later 2026-05-03 Adaptive Set-Expectations Cadence Refactor

After repeated cadence fixes, the no-issue `set_expectations_clearly` path had become overfit:

- It flattened messy real client requests into a static `clear review points` template.
- It handled safe fallback correctly but ignored client-specific asks like:
  - end-of-day updates
  - update contents (`what changed`, `what is next`, `open questions`)
  - preapproval before design decisions
  - close involvement / avoiding surprises
- Additional phrase bans were creating a circular fix-one-break-one loop.

Codex refactored this path to extract expectation signals from the original client message instead of treating all no-toggle expectation requests as the same cadence case.

New file:

- `lib/expectation-signals.ts`
  - Added `analyzeExpectationSignals(clientMessage)`.
  - Detects:
    - progress check-in
    - daily/end-of-day updates
    - every-change update requests
    - requested update contents
    - preapproval / sign-off for decisions
    - close involvement / alignment concern
  - Added `buildExpectationReply(tone, clientMessage)` for adaptive deterministic repair/fallback copy.
  - Added `expectationReplyCoversSignals(reply, clientMessage)` so validation can reject generic cadence copy when the client made more specific expectation asks.

Updated files:

- `lib/pipeline.ts`
  - Imports `buildExpectationReply`.
  - Deterministic cadence repair now builds message-specific expectation replies instead of always returning the same review-points template.
  - `fallbackResult` accepts optional `clientMessage`; no-issue `set_expectations_clearly` fallback uses adaptive copy when the original message is available.
  - Pipeline validation calls now pass `ctx.clientMessage` into `validateText`.
  - Final validation fallback also passes `clientMessage` so no-issue expectation fallback can remain adaptive.

- `lib/content-validator.ts`
  - `validateText` accepts optional `clientMessage`.
  - For no-issue `set_expectations_clearly`, validation now checks whether the reply covers specific expectation asks from the original message.
  - Generic cadence copy no longer passes when the client asked for daily updates, update contents, or decision preapproval.
  - Expanded expectation-boundary validation to accept daily/end-of-day or meaningful-progress update boundaries.

- `lib/prompt-builder.ts`
  - Imports `analyzeExpectationSignals` / `hasSpecificExpectationSignals`.
  - Added `expectationInstructionLines(clientMessage)`.
  - No-issue `set_expectations_clearly` rewrite prompts now include client-specific guidance and explicitly say not to collapse the reply into a generic review-points template.
  - No-issue `set_expectations_clearly` strict-regeneration prompts now require addressing the client's specific expectation asks directly.

- `app/api/generate/route.ts`
  - Fallback calls now pass `client_message` into `fallbackResult` where available.

- `tests/prompt-regressions.test.ts`
  - Added detailed messy-message coverage for:
    - daily/end-of-day updates
    - update contents
    - design-decision preapproval
    - close involvement / alignment
  - Added regression proving generic cadence copy fails for that detailed message.
  - Added regression proving deterministic repair returns message-specific copy, not the static review-points template.

Verification:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       66 passed (66)
```

### Later 2026-05-03 Set-Expectations Routing And Fallback Fix

A `set_expectations_clearly` test prompt about progress updates and communication cadence was incorrectly returned as scope-creep fallback copy:

```text
Just checking again — any progress yet? Also, can you send me updates whenever you make changes? I’d like to stay closely involved so we don’t waste time going in the wrong direction.
```

The logs showed all variants exhausting the pipeline with `ISSUE_MISALIGNMENT`, then falling back with `primary_issue=scope creep`. This happened because the route passed Claude's scenario classifier issue into the pipeline even when the selected goal was `set_expectations_clearly` and no fact toggle supported scope/payment/timeline/revision.

Codex changes:

- `app/api/generate/route.ts`
  - Added `resolvePipelineIssue`.
  - For `set_expectations_clearly`, the pipeline now uses only `goalToIssue(goal, factToggles)`.
  - If no relevant toggles are set, the pipeline issue remains `undefined` instead of inheriting a possibly wrong classifier value like `scope creep`.
  - Dedicated fallback goals (`ask_for_clarification`, `decline_politely`, `deescalate_tension`, `end_project`) also ignore classifier issue values.
  - Pipeline timeout and hallucination fallback paths now use `resolvePipelineIssue`.
  - Claude Code's in-progress change reducing `MAX_PIPELINE_CALLS` to `3` remains in place.

- `lib/pipeline.ts`
  - Claude Code's in-progress short-circuit remains in place: if initial validation contains `ISSUE_MISALIGNMENT`, the pipeline skips rewrite/regenerate and goes straight to fallback.
  - Added `EXPECTATIONS_FALLBACKS` for no-issue `set_expectations_clearly` fallback copy.
  - These fallbacks set update cadence/review checkpoints instead of mentioning scope, quote, budget, pricing, or proposal language.

- `lib/content-validator.ts`
  - Added cadence-specific expectation boundary detection for `set_expectations_clearly` when normalized issue is `other`.
  - Valid update-cadence copy like `Updates will happen at agreed review points, not after every change` can now pass without scope language.
  - Added cadence-specific next-step detection for phrases like `next progress update`.

- `tests/prompt-regressions.test.ts`
  - Imported `resolvePipelineIssue`.
  - Added coverage that no-toggle `set_expectations_clearly` fallback uses cadence language and does not leak scope/quote/pricing/budget/proposal language.
  - Added fallback validation coverage for no-toggle `set_expectations_clearly`.
  - Added coverage that `resolvePipelineIssue('set_expectations_clearly', noIssueToggles, 'scope creep')` returns `undefined`.
  - Added coverage that update-cadence Boundary-setting copy passes without `NO_BOUNDARY`, `NO_NEXT_STEP`, or `ISSUE_MISALIGNMENT`.

Verification:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       55 passed (55)
```

Follow-up after retesting:

The output no longer used scope-creep fallback copy, but all three variants still fell back:

```text
[pipeline] fallback tone=diplomatic primary_issue=unknown stage=pipeline_exhausted issues=["NO_NEXT_STEP","NO_DIPLOMATIC_ACK"]
[pipeline] fallback tone=boundary-setting primary_issue=unknown stage=pipeline_exhausted issues=["NO_NEXT_STEP","NO_BOUNDARY"]
[pipeline] fallback tone=firm primary_issue=unknown stage=pipeline_exhausted issues=["NO_NEXT_STEP","TOO_LONG"]
```

Root cause:

- The validator and fallback path understood cadence expectations, but the rewrite prompt still mapped:
  - `NO_BOUNDARY` to `Add a clear scope/budget boundary statement.`
  - `NO_NEXT_STEP` to `send quote/pricing/timing`
- The strict regeneration prompt also fell through to the standard scope/payment/timeline branch for `set_expectations_clearly`.

Additional Codex changes:

- `lib/pipeline.ts`
  - `runVariantPipeline` now passes the full generation context into `buildRewritePrompt`.

- `lib/prompt-builder.ts`
  - `buildRewritePrompt` now accepts optional `GenerationContext`.
  - For no-issue `set_expectations_clearly`, rewrite instructions repair toward communication cadence:
    - updates happen at agreed review checkpoints, not after every individual change
    - next progress update when this round is ready for review
  - Added a dedicated strict-regeneration branch for no-issue `set_expectations_clearly`.
  - The new strict branch forbids scope, budget, quote, pricing, proposal, and payment language.

- `tests/prompt-regressions.test.ts`
  - Added tests confirming strict regeneration uses communication-expectations language, not scope boundaries.
  - Added tests confirming rewrite prompts repair `NO_BOUNDARY` and `NO_NEXT_STEP` toward cadence language, not quote/pricing language.

Verification after the follow-up:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       57 passed (57)
```

Second follow-up after another retest:

The output still degraded to fallback, now with aligned cadence fallback copy:

```text
[pipeline] fallback tone=diplomatic primary_issue=unknown stage=pipeline_exhausted issues=["NO_BOUNDARY","FRAGMENTATION"]
[pipeline] fallback tone=boundary-setting primary_issue=unknown stage=pipeline_exhausted issues=["NO_NEXT_STEP","NO_BOUNDARY"]
[pipeline] fallback tone=firm primary_issue=unknown stage=pipeline_exhausted issues=["NO_NEXT_STEP","TOO_LONG"]
```

Root cause:

- The fallback copy was correct, but the UI still showed fallback because the pipeline reached `stage=pipeline_exhausted`.
- The no-issue `set_expectations_clearly` case has a narrow deterministic answer shape: set update cadence and state the next progress-update step.
- Sending this through shared-budget LLM rewrite/regenerate was fragile.
- The Diplomatic cadence fallback also started with `Got it.`, which could trigger `FRAGMENTATION`.

Additional Codex changes:

- `lib/pipeline.ts`
  - Updated the Diplomatic cadence fallback to `Got it on staying closely involved...` so it validates without `FRAGMENTATION`.
  - Added a local deterministic cadence repair before LLM rewrite/regenerate.
  - The repair only applies when:
    - `goal === 'set_expectations_clearly'`
    - `primaryIssue` is unset
    - all validation issues are cadence-shape/tone-shape issues such as `NO_BOUNDARY`, `NO_NEXT_STEP`, `NO_DIPLOMATIC_ACK`, `TOO_LONG`, `FRAGMENTATION`, `GENERIC`, or `REPETITION`
  - The repair returns `stage: 'rewrite'`, not `stage: 'fallback'`, so it should not trigger the fallback banner.
  - The repair does not consume pipeline LLM budget.

- `tests/prompt-regressions.test.ts`
  - Added tests confirming cadence fallback templates validate without fragmentation.
  - Added a pipeline test confirming cadence shape repair returns `stage: 'rewrite'` and leaves budget unchanged.

Verification after the second follow-up:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       59 passed (59)
```

Third follow-up after reviewing the improved live output:

The no-fallback cadence outputs were structurally correct, but Diplomatic still introduced unsupported process facts and an upsell-like process path:

```text
Work is progressing on schedule...
next planned check-in...
If closer involvement is a priority, I can scope out a collaboration structure...
```

Root cause:

- The prompt did not explicitly forbid unsupported schedule/check-in/current-process claims for cadence expectations.
- The validator did not reject `scope out a collaboration structure` for no-issue `set_expectations_clearly`.
- The deterministic cadence fallback still used slightly assumption-heavy wording.

Additional Codex changes:

- `lib/pipeline.ts`
  - Updated no-issue cadence templates to use `clear review points` and `next update once this round is ready for review`.
  - Removed `agreed review points`, `planned check-in`, and progress-status assumptions from deterministic copy.

- `lib/content-validator.ts`
  - Added `Thanks for checking in` as an approved Diplomatic acknowledgment opener.
  - Expanded cadence boundary matching to accept `updated`.
  - Added `hasUnsupportedExpectationClaim` for no-issue `set_expectations_clearly`.
  - It flags unsupported schedule/process claims such as:
    - work is `progressing`, `on schedule`, or `on track`
    - `planned check-in`, `planned review`, `scheduled check-in`
    - `agreed review points/checkpoints`
    - `current process` / `current brief`
    - `scope out` a collaboration/process/workflow structure

- `lib/prompt-builder.ts`
  - Updated cadence rewrite and strict-regeneration prompts to use `clear review points`.
  - Added explicit instructions not to say work is on schedule, mention planned check-ins, or offer to scope out a collaboration structure.

- `tests/prompt-regressions.test.ts`
  - Updated cadence tests for `clear review points` / `next update once this round is ready for review`.
  - Added a regression that the problematic Diplomatic output is flagged with `JUSTIFICATION_LEAK`.

Verification after the third follow-up:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       60 passed (60)
```

Fourth follow-up for Firm cadence output:

The Firm no-issue `set_expectations_clearly` output added an unsupported revision-round claim:

```text
Feedback runs through the two included revision rounds.
```

This is not safe unless provided by project context, and the cadence expectation goal should not invent revision policy.

Additional Codex changes:

- `lib/content-validator.ts`
  - Extended no-issue cadence unsupported-claim detection to flag included/remaining/used/available revision-round claims.

- `lib/prompt-builder.ts`
  - Updated no-issue cadence rewrite and strict-regeneration prompts to forbid mentioning included revision rounds.
  - Added `included revision rounds` to the cadence-specific forbidden examples for all tones.

- `tests/prompt-regressions.test.ts`
  - Added a Firm regression for the exact unsupported revision-round sentence.

Verification after the fourth follow-up:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       61 passed (61)
```

Fifth follow-up for Diplomatic cadence naturalness:

The no-issue `set_expectations_clearly` Diplomatic output became safe but unnatural/process-heavy:

```text
Noted on the check-in. Updates go out at review points, not after individual changes — that's when feedback gets incorporated. I'll send the next update once this round is ready for review.
```

This was not factually dangerous like the earlier failures, but it degraded naturalness and implied a formal check-in/process claim.

Additional Codex changes:

- `lib/content-validator.ts`
  - Extended no-issue cadence unsupported-claim detection to flag:
    - `Noted on the check-in`
    - feedback `gets/is/will be incorporated`

- `lib/pipeline.ts`
  - Added `JUSTIFICATION_LEAK` to the deterministic cadence repair issue set.
  - This lets unsupported cadence process claims repair locally to the safe cadence template instead of going through LLM retries or fallback.

- `lib/prompt-builder.ts`
  - Updated cadence rewrite and strict-regeneration prompts to forbid:
    - `Noted on the check-in`
    - `feedback gets incorporated`
  - Diplomatic cadence strict prompt now prefers `Thanks for checking in.`

- `tests/prompt-regressions.test.ts`
  - Added a regression for the exact Diplomatic output above.
  - Added a pipeline regression confirming unsupported cadence process claims repair deterministically to the safer `Thanks for checking in.` template.

Verification after the fifth follow-up:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts --reporter=verbose

Test Files  1 passed (1)
Tests       63 passed (63)
```

### Later 2026-05-03 Diplomatic Redundancy Prompt Nudge

Codex made two prompt-only edits in `lib/prompt-builder.ts` to reduce redundant Diplomatic scope phrasing.

- In the main `### Diplomatic` system prompt block, added guidance immediately after the forward-momentum bullet:
  - `State the boundary in one clause. Do not restate it with different wording in the same sentence, e.g. "outside the brief — these aren't covered under the current scope." Pick one phrasing and move to the next step.`

- In the Diplomatic branch of `buildStrictVariantPrompt`, added a `FORBIDDEN` bullet immediately after the rule against correcting the client's framing:
  - `redundant scope phrasing, such as saying both "outside the brief" and "not covered under the current scope"`

No validator, type, or test files were changed.

Verification:

```text
npx.cmd vitest run tests/prompt-regressions.test.ts

Test Files  1 passed (1)
Tests       52 passed (52)
```

Notes:

- Plain `npx vitest run tests/prompt-regressions.test.ts` was blocked by PowerShell's `npx.ps1` execution policy.
- Sandboxed `npx.cmd vitest run tests/prompt-regressions.test.ts` hit a Vite `spawn EPERM` startup error.
- Running `npx.cmd vitest run tests/prompt-regressions.test.ts` outside the sandbox succeeded.

### Later 2026-05-03 Targeted Output Polish

After testing the scope-creep prompt:

```text
Hey, the homepage looks good overall. Can you just quickly update the pricing section, add these two testimonials, adjust the hero area, and make sure the mobile version looks different too? Shouldn't take long since the design is already mostly done.
```

The generated output was sendable but Diplomatic still chose the safe generic opener (`Got the list`) instead of mirroring the client's explicit praise, and Boundary-setting still used neutral scope wording rather than a more terminal register.

Codex made two targeted prompt-only changes in `lib/prompt-builder.ts`:

- Diplomatic praise mirroring:
  - Added a `Praise priority` rule under `### Diplomatic`.
  - If the client gives explicit, unambiguous praise about the work, Diplomatic should mirror that praise before the boundary.
  - Examples added: `Glad the homepage is landing well.`, `Glad that direction is working.`, `Glad the design is landing well.`
  - The rule warns not to over-mirror vague, backhanded, or hostile comments.
  - Added the same guidance to the Diplomatic branch of `buildStrictVariantPrompt` so rewrite/regeneration paths preserve it.

- Boundary-setting terminal wording:
  - Added guidance under `### Boundary-setting` to prefer terminal wording over neutral scope description.
  - Preferred examples added: `won't be folded into the current scope`, `won't be added to the current round`, `isn't moving forward as part of this scope`.
  - The rule specifically avoids treating wordier/passive phrases like `will need to be quoted separately` as preferred Boundary-setting language.
  - Added the same guidance to the Boundary-setting branch of `buildStrictVariantPrompt`.

Tests updated in `tests/prompt-regressions.test.ts`:

- Imported `SYSTEM_PROMPT`.
- Added tests confirming the main system prompt contains:
  - explicit praise mirroring priority
  - no over-mirroring warning
  - terminal Boundary-setting wording examples
- Added tests confirming `buildStrictVariantPrompt` contains the same Diplomatic and Boundary-setting guidance.

Verification:

```text
npm.cmd test -- tests\prompt-regressions.test.ts tests\validators.test.ts tests\adaptive.test.ts

Test Files  3 passed (3)
Tests       129 passed (129)
```

`npx.cmd tsc --noEmit --pretty false` still fails only on pre-existing unrelated issues already listed below:

- Stripe invoice typing issues in `app/api/webhooks/stripe/route.ts`
- Chrome extension missing `chrome` globals/types
- `lib/adaptive.ts` unrelated cast warning
- `tests/subscription.test.ts` imports helpers not exported by `lib/subscription`

### Later 2026-05-03 Validator Tightening For Output Regressions

After another generation test, two new quality regressions appeared:

1. Firm produced stealth lecturing:

```text
The current brief doesn't cover them regardless of where the design stands.
```

This was semantically the same forbidden "effort/duration does not matter" correction, but the regex only caught narrower forms like `regardless of how long`.

2. Boundary-setting listed the individual client requests:

```text
The pricing update, testimonials, hero edits, and mobile adjustments are separate work.
```

This violated the prompt's Boundary-setting rule to avoid counting/listing the client's items, but there was no deterministic validator enforcing it.

Codex changes:

- `lib/types.ts`
  - Added a new validation issue: `BOUNDARY_LISTING`.

- `lib/content-validator.ts`
  - Extended `LECTURING_PATTERNS` to catch broader stealth-correction phrasing:
    - `regardless of where`
    - `regardless of what`
    - `regardless of how`
    - `no matter where`
    - `no matter what`
    - `no matter how`
  - Added `hasBoundaryItemListing`.
    - Flags Boundary-setting text that contains explicit count/list framing like `those four updates`.
    - Flags comma-separated lists of 3+ likely requested work items, e.g. pricing/testimonials/hero/mobile.
  - Added `BOUNDARY_LISTING` to `HARD_FAIL_ISSUES`.
  - Updated boundary detection so the newly preferred terminal wording is recognized as a valid boundary:
    - `won't be folded`
    - `won't be added`
    - `won't be included`
    - `isn't moving forward as part of`

- `lib/prompt-builder.ts`
  - Added `BOUNDARY_LISTING` rewrite guidance:
    - Boundary-setting must not list/count the client's requested items.
    - Replace item lists with collective wording like `these changes` or `that request`.
    - Keep the terminal boundary and next step brief.

- `tests/prompt-regressions.test.ts`
  - Added tests that hard-fail:
    - `regardless of where the design stands`
    - `no matter how finished the design is`
    - Boundary-setting comma-listing of pricing/testimonials/hero/mobile
    - Boundary-setting count phrasing like `Those four updates`
  - Added a positive test confirming clipped collective Boundary-setting wording still passes:
    - `Those changes won't be folded into the current scope. I'll send a standalone quote.`

Verification:

```text
npm.cmd test -- tests\prompt-regressions.test.ts tests\validators.test.ts tests\adaptive.test.ts

Test Files  3 passed (3)
Tests       134 passed (134)
```

`npx.cmd tsc --noEmit --pretty false` still fails only on the same unrelated existing issues listed above; no new touched-file TypeScript errors were introduced.

### Context

Claude Code had implemented the main prompt-system hardening pass for Firmly:

- variant-aware system prompt opening and final check
- tone/goal-aware strict regeneration prompt
- tone-aware lecturing rewrite guidance
- route-level fallback through per-tone `fallbackResult`
- `NO_DIPLOMATIC_ACK` validation
- de-escalation boundary/next-step exception
- hallucination detect -> rewrite -> fallback path
- deterministic prompt regression tests

Codex audited that pass and found remaining output-quality issues:

1. Fallback text could still bypass the new validator. In particular, several Diplomatic fallback strings opened directly with the boundary, which conflicts with `NO_DIPLOMATIC_ACK`.
2. Single `NO_NEXT_STEP` / `NO_BOUNDARY` issues still passed because validation was score-based unless the issue appeared in `HARD_FAIL_ISSUES`.
3. `app/api/regenerate/route.ts` still blocked `next build` because TypeScript could not prove `result.data` remained defined after drift retry reassignment.

### Files Changed In This Follow-Up

- `lib/pipeline.ts`
- `lib/content-validator.ts`
- `app/api/regenerate/route.ts`
- `tests/prompt-regressions.test.ts`
- `CODEX_SUMMARY_EDITS.md`

### `lib/pipeline.ts`

Updated fallback copy so route-level and pipeline fallbacks align with the same tone/goal quality rules as normal generated text.

Specific fallback changes:

- Payment/Diplomatic fallbacks now start with approved acknowledgment openers:
  - `Understood.`
  - `Understood on the payment timing.`
- Scope/Diplomatic fallbacks now start with approved acknowledgment openers:
  - `Thanks for sending these over.`
  - `Got the list — ...`
- Timeline/Diplomatic fallbacks now start with approved acknowledgment openers:
  - `Understood.`
  - `Thanks for the update.`
- Revision/Diplomatic fallbacks now start with approved acknowledgment openers:
  - `Noted on the revision request.`
  - `Got it — ...`
- Other/Diplomatic fallbacks now start with approved acknowledgment openers:
  - `Thanks for sending this over.`
  - `Got it — ...`
- Decline/Diplomatic fallback now starts with `Understood.` so it passes `NO_DIPLOMATIC_ACK`.
- Revision/Boundary fallback now includes a concise path forward:
  - `A separate quote will follow if needed.`
- Payment/Firm fallback now includes an explicit initiated next step:
  - `Once payment is confirmed, I'll send them over.`

Reason:

- `fallbackResult` returns `stage: 'fallback'`, `issues: []`, and `score: 100`, so bad fallback text can otherwise bypass validation. The fallback copy itself needs to satisfy the current validator.

### `lib/content-validator.ts`

Strengthened validation so missing boundary/next-step no longer passes as a single score-only issue.

Changes:

- Added `NO_BOUNDARY` to `HARD_FAIL_ISSUES`.
- Added `NO_NEXT_STEP` to `HARD_FAIL_ISSUES`.
- Preserved the existing exceptions:
  - `deescalate_tension` still skips boundary and next-step checks.
  - `end_project` still skips boundary checks.
- Added a new exception:
  - `decline_politely` skips next-step checks because that goal uses closure/current-work language rather than an action path.
- Expanded `hasBoundary` to treat `isn't covered` / `isnt covered` as equivalent to `not covered`.
- Expanded `hasNextStep` for concise professional wording:
  - accepts `quote/pricing/estimate/proposal will follow`
  - accepts `quote follows`
  - accepts `separate/revised quote/pricing/estimate/proposal`
  - accepts `current work/project continues/stays/remains`
- Added revision-specific next-step detection so concise revision fallback language like `A separate quote will follow` passes.

Reason:

- A reply missing a required boundary or next step is not "send without editing."
- Boundary-setting sometimes uses clipped forms like `A separate quote will follow`; those should pass without forcing softer `I'll...` phrasing.

### `app/api/regenerate/route.ts`

Fixed the TypeScript narrowing issue around `result.data`.

Changes:

- After successful validation, introduced a narrowed mutable `responseData`.
- Drift retry updates `responseData` when the retry result is accepted.
- Voice-rule stripping, persistence, and response JSON now use `responseData`.

Reason:

- `result` can be reassigned during drift retry, so TypeScript could not guarantee `result.data` was defined later at `result_text: result.data.response_text`.
- Behavior is unchanged; this is a type-safety/build reliability fix.

### `tests/prompt-regressions.test.ts`

Added focused regression coverage for the new hard-fail and fallback behavior.

New checks include:

- `NO_NEXT_STEP` hard-fails a scope-boundary reply with no action path.
- `NO_BOUNDARY` hard-fails a scope-boundary reply with no boundary statement.
- `decline_politely` does not require a next step when it provides closure.
- Route-level fallback variants validate successfully for the main goal paths:
  - `enforce_scope_boundary`
  - `offer_paid_extension`
  - `request_payment_before_continuing`
  - `set_expectations_clearly` with `outside_scope`
  - `decline_politely`
  - `deescalate_tension`
  - `end_project`
  - `ask_for_clarification`
- Diplomatic fallback variants for boundary-like goals open with approved acknowledgment patterns.

### Verification

Focused regression suite:

```text
npm.cmd test -- tests\prompt-regressions.test.ts tests\validators.test.ts tests\adaptive.test.ts

Test Files  3 passed (3)
Tests       125 passed (125)
```

TypeScript:

```text
npx.cmd tsc --noEmit --pretty false
```

The previous `app/api/regenerate/route.ts` `result.data is possibly undefined` error is resolved.

Remaining TypeScript failures are pre-existing/unrelated to this prompt-system follow-up:

- Stripe invoice typing issues in `app/api/webhooks/stripe/route.ts`
- Chrome extension missing `chrome` globals/types
- `lib/adaptive.ts` unrelated cast warning
- `tests/subscription.test.ts` imports helpers not exported by `lib/subscription`

### Notes For Claude Code

- The fallback copy is now intentionally validator-compliant. If fallback wording changes later, run the focused regression suite because fallbacks bypass normal validation.
- `NO_BOUNDARY` and `NO_NEXT_STEP` are now hard failures. If a future goal legitimately should not require them, add an explicit goal exception rather than weakening the hard-fail list.
- `decline_politely` intentionally skips `NO_NEXT_STEP`; it should refuse and close, not open an action path.
- Boundary-setting should keep concise path-forward language like `A separate quote will follow` valid; avoid forcing all next steps into `I'll...` phrasing.

## Scope

Two user requests were handled:

1. Resume and verify the final three patch fixes:
   - `endingWithoutCopy` guard behavior
   - strip/replacement grammar cleanup
   - webhook `updated_at` ownership cleanup
2. Fix the `/app` generator page layout and scrolling behavior.

## Patch Fix Verification

### Already Implemented Before Codex

- `lib/adaptive.ts`
  - `endingWithoutCopy` was already using:
    - last 3 events are all refines
    - and fewer than 2 copy events exist in the recent window
  - It no longer suppresses `preferred_variant` just because the last 3 events are refines.

- `tests/adaptive.test.ts`
  - Already had coverage for suppressing when last 3 are refines and copy evidence is weak.
  - Already had coverage for burst-refine behavior where enough copies still derive `preferred_variant`.

- `lib/subscription.ts`
  - Pure helpers already omitted `updated_at`.
  - `buildNewSubscriptionPayload` comment documents that the webhook caller sets `updated_at`.

- `app/api/webhooks/stripe/route.ts`
  - Webhook handler already set `updated_at` at write time for subscription upsert/update calls.

### Codex Changes For Patch Fixes

- `lib/validators.ts`
  - Hardened post-strip cleanup from leading comma/semicolon only to broader leading punctuation:
    - before: `[,;]`
    - after: `[,;:.!?]+`
  - This keeps cleanup aligned with the requested "leading punctuation" behavior.

- `tests/validators.test.ts`
  - Added a regression test for broader leading punctuation artifacts:
    - input: `"I was wondering if. confirm the scope."`
    - expected: result starts with `"Confirm the scope."`, not punctuation.

- `app/api/webhooks/stripe/route.ts`
  - Removed unused `PLAN_CREDITS` import.

- `tests/subscription.test.ts`
  - Added a regression test confirming `buildPlanUpdatePayload` does not include `updated_at`.

### Patch Fix Verification Results

- `npm.cmd test`
  - Passed outside sandbox.
  - 3 test files passed.
  - 103 tests passed after later layout work.

Notes:

- Plain `npm test` failed because PowerShell blocked the `npm.ps1` shim.
- Sandboxed `npm.cmd test` failed with Vitest/Vite `spawn EPERM`.
- Running `npm.cmd test` outside the sandbox succeeded.

## Generator Layout Fix

### Root Cause Found

The `/app` page was using a two-column generator layout with:

- `grid grid-cols-1 lg:grid-cols-[420px,1fr]`
- `lg:sticky lg:top-[80px]` on the form column
- conditional mobile ordering with `order-1` / `order-2`
- an always-present results placeholder area with `min-h-[300px]`

That made the form behave like a sticky/floating side panel while results could be reordered above it on mobile. The result was a layered, overlapping-feeling scroll experience instead of clean document flow.

The message textarea also capped auto-resize at `320px`, which could create an inner-scroll feeling for long pasted messages.

### Codex Changes For Layout

- `app/app/page.tsx`
  - Replaced the sticky two-column grid with one vertical page flow:
    - nav
    - heading
    - input card
    - loading/results section below the input card
  - Removed generator-specific:
    - `lg:sticky`
    - `lg:top-[80px]`
    - mobile `order-*` swapping
    - two-column grid wrapper
    - empty results placeholder with `min-h-[300px]`
  - Results now render only when `loading || results`.
  - Results section uses `mt-10 sm:mt-12` for clear separation.
  - Kept `resultsRef` and smooth `scrollIntoView({ behavior: 'smooth', block: 'start' })`.
  - Changed `resultsRef` type to `HTMLElement`.

- `components/generator/ClientMessageInput.tsx`
  - Changed textarea auto-resize so the page owns scrolling:
    - before: `Math.min(el.scrollHeight, 320) + 'px'`
    - after: `` `${el.scrollHeight}px` ``
  - This avoids a nested scroll container for long client messages.

### Layout State After Changes

- Form and results are separate vertical sections.
- Results mount below the form.
- The generator/results area no longer uses sticky, fixed, absolute, `order-*`, or nested overflow behavior.
- The page uses one normal main scroll.
- Existing sticky top nav remains unchanged.
- Existing global fixed `body::before` noise overlay remains unchanged; it is decorative and pointer-events disabled.
- Result cards still use `overflow-hidden` for card border/header clipping; this does not create scroll conflict.

## Verification After Layout Work

- `npx.cmd eslint app\app\page.tsx components\generator\ClientMessageInput.tsx`
  - Passed.

- `npm.cmd test`
  - Passed outside sandbox.
  - 3 test files passed.
  - 103 tests passed.

## Known Unrelated Issues

Global `npm.cmd run lint` still fails, but not because of the Codex layout changes.

Unrelated existing lint blockers observed:

- `app/settings/page.tsx`
  - `react-hooks/set-state-in-effect` around synchronous `setForm` / `setStyleRules` in an effect.

- `hooks/useCredits.ts`
  - `react-hooks/set-state-in-effect` triggered by `useEffect(() => { fetchCredits() }, [fetchCredits])`.

- `hooks/useProfile.ts`
  - `react-hooks/set-state-in-effect` triggered by `useEffect(() => { fetchProfile() }, [fetchProfile])`.

- `lib/prompt-builder.ts`
  - Parsing error around line 79: `',' expected`.

These were intentionally not fixed because the user requested layout-only changes after the patch verification work.

## Files Changed By Codex

- `CODEX_SUMMARY_EDITS.md`
- `app/app/page.tsx`
- `components/generator/ClientMessageInput.tsx`
- `lib/validators.ts`
- `tests/validators.test.ts`
- `app/api/webhooks/stripe/route.ts`
- `tests/subscription.test.ts`
