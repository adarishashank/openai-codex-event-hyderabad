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
