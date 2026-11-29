# Ripple build log

## Plan — 2026-11-29 07:45 UTC

- Recovered the original Ripple brief from the recorded Entire conversation.
- Accepted the user's one-hour limit and scoped three build versions.
- Created the version plan in `RIPPLE_PLAN.md` and initialized the Vinext app.
- Confirmed the repository is clean and Entire uses `git-branch` storage.
- Automatic Codex hooks still require trust review; milestone logging uses the
  real transcript through `entire session attach`.
- No OpenAI API key is set in the execution environment. Live integration will
  expose a clear configuration path; the sample demo will be labeled explicitly.

## V0.1 — Review workspace

- Added a responsive Ripple workspace with file import, a three-file sample,
  exact before/after cards, per-edit accept/skip, bulk acceptance, undo, and previews.
- Sample analysis is explicitly labeled and makes no model call.
- Originals remain immutable; accepted edits are derived from validated spans.
- Added an explicit catering-deadline question instead of silently moving it.
- Check: TypeScript completed successfully (`tsc --noEmit`).
- Local browser preview is blocked by the sandbox's `listen EPERM` restriction.
  UI verification will use the private hosted version.
- User supplied an OpenAI key. Configured it as a hosted secret and in an ignored,
  permission-restricted local development file. The value is excluded from Git.

## V0.2 — Live change engine

- Added a server-side OpenAI Responses integration using strict structured output,
  bounded inputs, timeout handling, and no response persistence (`store: false`).
- Added exact-match and overlap checks plus calendar parsing, date validation,
  identifier/timezone preservation, and protection against invalid partial edits.
- Recurring event date edits are explicitly excluded from this prototype.
- A real API request returned HTTP 200 and five valid edits across the sample
  bundle, including the correct 04:30–06:30 UTC calendar time.
- The live model omitted the catering question. Added a conservative deadline
  scan that flags unchanged deadlines for human review without rewriting them.
- Checks: 15 engine/API tests passed; TypeScript and the Worker production build
  passed before the deadline-scan follow-up. Final checks will cover that change.
- Published the V0.1 transcript checkpoint `c42d30a2fd91` after verifying that
  the supplied API key is absent from all checkpoint file contents.

## V1.0 — Complete bundle workflow

- Added ZIP export containing the revised files and a human-readable review report.
- Pending/skipped edits and unresolved decisions retain original content; the
  report explicitly records their status. Export filenames cannot contain paths.
- Added export feedback, keyboard analysis shortcut, readable narrow-screen
  layouts, and the event demo script.
- Checks: 20 behavioral tests and TypeScript passed. ZIP interoperability was
  verified with Python's independent ZIP reader, including CRCs and Unicode.
- A real OpenAI response, passed through the final validator, yields five valid
  edits, the catering decision, and no validation warnings.
- V0.2 transcript checkpoint: `617f00a1a8a3`; secret scan passed before upload.
- Packaging the private hosted app; browser checks and publication evidence follow.

## Final verification and delivery — 2026-11-29 08:23 UTC

- Core implementation and final checks finished inside the one-hour timebox.
  Source milestones were pushed as `e7364f1` (v0.1), `716ab0c` (v0.2), and
  `19c0731` (v1.0).
- Final checks: 20/20 tests, TypeScript, production Worker/client build, and
  staged whitespace validation passed. No application changes followed those
  checks; this handoff only updates documentation.
- A real OpenAI sample request returned HTTP 200. The final validator accepted
  five edits across three files, preserved the calendar identity, converted
  10 AM–noon IST to 04:30–06:30 UTC, and added the unmodified catering deadline
  as a decision. No validation warnings remained.
- An offline harness built from the actual React workspace rendered in Chrome.
  Sample analysis showed seven edits, three affected files, and one decision.
  Individual acceptance was observed. Native browser control became unreliable;
  browser undo/export and mobile layout are not claimed as verified. The export
  engine and ZIP format are covered by the automated behavioral checks.
- The authenticated Entire page visibly showed all three version commits and
  the redacted API-key message. V1.0 checkpoint `bb90af19bd4e` was pushed after
  checking stored checkpoint contents for the supplied key.
- Release package: `ripple/outputs/ripple-v1.0.tar.gz`, approximately 417 KB.
  Source and compiled output were checked for the API key; it is absent.
- Hosting remains incomplete. The private Site exists and its runtime secret is
  configured, but no version was published. Automatic approval review rejected
  providing the temporary hosting credential to Git because sandbox approvals
  are disabled. No alternate path was used to bypass that rejection.
- The local development server is also blocked inside this agent sandbox by
  `listen EPERM`. The user can run `npm run dev` from `ripple/` in their terminal;
  dependencies and the ignored, permission-restricted key file are ready.
- The final documentation and this actual transcript are being attached and
  uploaded as a final delivery checkpoint, in addition to the version checkpoints.

## Session credential check

- Final delivery checkpoint: `f0b7c78fe9a1`, linked to `408099c`.
- A broader credential check found that Entire's default redaction had missed
  two temporary Sites repository tokens in earlier raw transcript records. Both
  were already expired (07:55 and 08:18 UTC); the OpenAI API key remained redacted.
- Replaced six token occurrences in four current checkpoint files with
  `REDACTED`, refreshed their content hashes, and added a checkpoint-branch
  correction commit. This was a normal forward commit; historical Git objects
  were not rewritten and can still contain the expired tokens.
- Added an Entire custom redaction rule for the Sites token format to protect
  future captures. The final scan checked 27 checkpoint files against all three
  observed credentials and found no literal matches in the current branch tree.
