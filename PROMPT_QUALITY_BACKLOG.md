# Prompt Quality Backlog

Status as of 2026-05-03 — most original entries resolved. Remaining items are either deferred design decisions or low-priority polish.

---

## ✅ Resolved this session

| Original ID | Resolution |
|---|---|
| A1. Diplomatic over-explanation impulse | Added system-prompt + strict-prompt rule banning speculative justification clauses ("each require their own scope and timeline"). Tests added. |
| A2. Firm count-focused phrasing | Added system-prompt + strict-prompt rule banning quantification of client requests ("those four items"). Tests added. |
| A3. "is required" slips past LEGAL_TONE | Extended `LEGAL_TONE_PATTERNS` with payment-domain-scoped regex `(payment\|deposit\|invoice\|balance\|fee\|amount\|funds) (is\|are) required`. Avoids false positives on natural English uses. Tests added. |
| A4. decline_politely consistent fallback rate | Resolved indirectly by Codex's MAX_PIPELINE_CALLS reduction + ISSUE_MISALIGNMENT short-circuit + per-tone fallback alignment. Cost/latency now bounded. |
| B2. BOUNDARY_LISTING misses 2-item lists | Extended `hasBoundaryItemListing` to detect "Both X and Y" patterns when scope-nouns + scope-keywords co-occur. Tests added. |
| B3. deescalate accepts client's framing as fact ("delay") | Updated deescalation fallback strings, validator (`JUSTIFICATION_LEAK` for fault-acceptance phrases), prompt instruction lines, and system prompt rule to use neutral framing ("what's been completed" instead of "what's causing the delay"). Tests added. |

---

## Deferred (design decision needed before implementing)

### B1. ISSUE_LOCK looseness on multi-issue client messages

**Observation:** When the client message contains both payment-conditional language AND scope-creep requests, Firm and Boundary-setting addressed BOTH issues, not just the goal-selected one. Example from payment testing:

Goal: `request_payment_before_continuing`
Client said: *"I just need a few more changes... Can you update the homepage layout and change the colors first? I'll pay once everything feels final."*

Firm output addressed both: *"Payment comes before any additional work — including the homepage layout and color changes. Those aren't part of the current round and will need a separate quote in any case."*

This violates the spec's `ISSUE LOCK (STRICT)` rule but feels contextually correct because the client message genuinely contains both issues.

**Decision needed:** Is this a bug or correct behavior?
- If bug: tighten the prompt to refuse multi-issue handling, force user to send a follow-up for the second issue.
- If feature: officially relax `ISSUE_LOCK` for genuinely multi-issue inputs and document the relaxation.

**Status:** Awaiting product decision before implementing.

---

## Low priority / insufficient data

### B4. "in any case" filler

**Observation:** Firm payment output once used *"...will need a separate quote in any case."* Mild filler that adds nothing.

**Frequency:** 1 occurrence in 1 test. Insufficient data to act.

**Action:** Watch for recurrence in further testing. If it appears in 3+ outputs, add to a soft filler-words list. Don't fix preemptively — risk of false positives on legitimate uses.

---

### C1. Other goal fallback strings audit

**Observation:** We discovered Boundary-setting scope fallback strings predated the terminal-wording polish round and updated those. Codex subsequently updated many other fallback strings (payment, scope, timeline, revision, other, decline, end_project, deescalate, expectations) for ack-opener compliance and validator-passing.

**Status:** Most fallback strings are now validator-compliant per Codex's audit work. The existing test `route-level fallback variants pass deterministic text validation for every goal` covers the major paths.

**Remaining concern:** No formal audit covering EVERY tone × issue × goal cross-product. Likely fine, but a one-time exhaustive audit could surface edge cases.

**Risk:** Low.

---

### C3. Model defaults to safest acknowledgment opener even when warmer fits

**Observation:** Even after praise-priority was added (and reinforced in `buildStrictVariantPrompt`), the model occasionally still picks "Got it" or "Got the list" instead of mirroring praise like "Glad the homepage is landing well."

**Status:** Reduced significantly after praise-priority + the praise-mirror enforcement in strict prompts. Still occurs occasionally — mostly variance.

**Suggested fix (if persists across more samples):** Promote praise-priority from "Prefer this over generic openers" to a hard requirement when explicit praise is detected. Risk: over-firing on backhanded compliments.

---

## Testing coverage status

Goals tested with real client messages this iteration:
- ✅ `enforce_scope_boundary` — multiple rounds, strong
- ✅ `request_payment_before_continuing` — clean
- ✅ `decline_politely` — uses fallbacks heavily, all sendable
- ✅ `set_expectations_clearly` — extensively reworked by Codex
- ✅ `offer_paid_extension` — strong
- ✅ `deescalate_tension` — clean (post-fixes)

Goals NOT yet tested:
- `ask_for_clarification`
- `end_project`

Fact-toggle interactions NOT yet tested in this iteration:
- `keep_relationship=true/false` toggling
- `repeat_offender=true`
- `payment_overdue=true` (vs. inferred from goal)

---

## How to use this file

1. **Resolved items** are listed at the top for historical reference. Trim the section once memory is no longer useful.
2. **Deferred items** need product decisions before any code change.
3. **Low priority items** are tracked but not actionable without recurrence data.
4. Dele
te this file once the deferred decisions are made AND no low-priority items have recurred.
