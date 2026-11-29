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
