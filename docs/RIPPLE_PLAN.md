# Ripple: one-hour build plan

## Product

**One change. Every affected file. You stay in control.**

Ripple takes a small bundle of text, Markdown, and iCalendar files plus a change
request. It proposes exact, reviewable edits across the bundle, flags decisions
that need a human, and exports only the changes the user accepts.

The event demo moves a workshop from Friday afternoon to Monday morning.
The invitation, agenda, and calendar change together; a catering deadline remains
a question until the user decides what it should become.

## Timebox

Start: 2026-11-29 07:45 UTC. Target: 08:45 UTC (14:15 India time).
Ship the complete core workflow within one hour. Versioned commits and Entire
checkpoints record the plan, implementation, checks, and remaining limits.

| Version | Budget | Deliverable | Exit check |
| --- | --- | --- | --- |
| Plan | First 10 minutes, including scaffold | Scope, architecture, sample documents, project setup | Plan committed; dependencies installed |
| 0.1 | Next 20 minutes | Workspace, imports, visible demo analysis, change cards, accept/reject | Sample workflow works; type check passes |
| 0.2 | Next 20 minutes | OpenAI structured analysis, exact patch validation, calendar validation, ambiguity handling | Engine and API contract tests pass |
| 1.0 | Last 10 minutes | ZIP export, undo, responsive QA, production build, deployment and session logging | Export verified; build passes; session checkpoint pushed |

## Architecture

- React and TypeScript UI with Vinext, packaged as a Cloudflare Worker for Sites.
- Browser memory owns uploaded documents and review decisions. No document database.
- `/api/analyze` sends the change request and documents to the OpenAI Responses API.
- The model produces a constrained proposal, never executable code or arbitrary paths.
- A deterministic validator resolves exact source spans, rejects ambiguous matches,
  overlapping edits, unsupported files, and invalid calendar changes.
- Accepted edits are applied against immutable originals. Rejecting or undoing edits
  restores the appropriate original content.
- ZIP export contains the entire revised bundle and a review report; unresolved
  decisions remain unchanged and are listed explicitly.
- A clearly labeled sample mode remains usable without an API key. Live analysis
  uses a server-side key, or a key entered for the current browser session only.

## Required behavior

- Import `.txt`, `.md`, and `.ics`, with explicit count and size limits.
- Show the file and exact before/after text for every proposed edit.
- Allow per-edit acceptance/rejection, bulk acceptance of validated edits, and undo.
- Surface uncertain dependencies as questions, never silently guess a deadline.
- Preserve calendar UID, timezone, and unaffected properties; reject invalid results.
- Report upload, validation, timeout, API, empty-result, and missing-key errors.
- Keep keys out of source, logs, exports, URLs, and persistent browser storage.
- Handle keyboard navigation and narrow screens.

## Scope boundaries

PDF/Word parsing, live Google Drive writes, collaboration, accounts, payments,
background syncing, and arbitrary binary attachments are later versions.
This prototype proposes changes and exports files; it does not send invitations.

## Verification

Test the consequential behavior: repeated/absent source text, overlap prevention,
mixed accept/reject decisions, stale proposals, malformed calendars, ZIP content,
and malformed upstream model responses. Run TypeScript and production build.
Exercise sample import → analyze → review → export in the browser when preview
infrastructure is available. Record any limitation accurately.

## Session recording

Use the existing actual Codex session and Entire's supported `git-branch` backend.
Since hook trust is pending, attach the actual transcript at version milestones,
push `entire/checkpoints/v1`, and verify the final checkpoint. Never synthesize
a transcript or invent checkpoint identifiers.
