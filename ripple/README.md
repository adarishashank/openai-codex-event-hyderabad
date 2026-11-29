# Ripple

**One change. Everything in sync.**

Ripple proposes coordinated edits across text, Markdown, and iCalendar files.
Review exact differences, accept or skip each edit, resolve uncertain dependencies,
and download the updated bundle with a review report.

## Run locally

Requires Node.js 22.13 or newer and npm.

```sh
npm install
cp -n .dev.vars.example .dev.vars
# Set OPENAI_API_KEY in .dev.vars. Keep this ignored file private.
npm run dev
```

Open the local URL printed by the dev server (normally http://localhost:5173).
The sample demo works without an API key. Live AI uses the server secret, or an
optional key held only in browser memory and sent to the server for each request.
Never place a key in a client-prefixed environment variable.

## Checks

```sh
npm test
npm run check
npm run build
```

ZIP interoperability tests use Python 3's standard `zipfile` module. No Python
packages are required. The app itself has no Python dependency.

## What ships in v1.0

- Up to 12 UTF-8 `.txt`, `.md`, and `.ics` files, 80 KB each / 240 KB total.
- OpenAI Responses with strict structured output, bounded inputs, and timeouts.
- Exact, unique source matches; overlapping or stale patches are rejected.
- Calendar syntax/date checks and preserved event IDs and timezone representation.
- Per-edit accept/skip, bulk approval, undo, and previews from immutable originals.
- A conservative deadline scan supplements model-generated questions.
- ZIP export with only approved edits applied and unresolved decisions documented.
- Responsive UI, keyboard controls, native dialogs, and reduced-motion support.

Live analysis sends the documents and change request to OpenAI. The app does not
persist document contents or keys in a database or browser storage. Responses are
requested with `store: false`. File review and ZIP export happen in the browser.

## Limits

This event prototype supports ordinary event calendars. It leaves recurring date
changes to calendar applications. Complex parameter encodings may be rejected.
It does not send calendar invitations or modify files in cloud storage. Model
analysis can miss dependencies; inspect the bundle before sharing.

Keep the hosted Site owner-private while it uses a shared server API key. Add
per-user authorization and rate limits before opening it to a public audience.

## Architecture

- `components/ripple-workspace.tsx`: upload, analyze, review, and export UI.
- `app/api/analyze/route.ts`: server-only analysis endpoint.
- `lib/analyzer.ts`: model request/schema and upstream error handling.
- `lib/engine.ts`, `lib/calendar.ts`: deterministic patch and calendar checks.
- `lib/export.ts`, `lib/zip.ts`: revised files, review report, and standard ZIP.
- `tests/`: behavioral validation and independent ZIP compatibility checks.

Vinext builds the React app into a Cloudflare Worker. `.openai/hosting.json` binds
the private Site; runtime secrets are configured through Sites, never in source.

## Event delivery status

Versions 0.1, 0.2, and 1.0 are committed and pushed to GitHub. The application,
20 behavioral tests, TypeScript check, and production build are complete. A real
OpenAI request and final patch validation succeeded. The browser sample rendered
and an individual edit was accepted; a full browser export flow and mobile layout
were not verified in this restricted environment.

The Site is created but **not deployed**. Automatic approval review blocked
supplying the temporary hosting credential to Git because sandbox approvals are
disabled. The agent environment also blocks binding a local preview server. Run
the commands above in your own terminal to use the full app. The existing event
checkout already has a private `.dev.vars` configured; do not overwrite it.

The local release package is `outputs/ripple-v1.0.tar.gz` (generated, ignored by
Git). It contains the production Worker and hosting manifest, without API keys.

The parent repository's `docs/RIPPLE_PLAN.md`, `docs/BUILD_LOG.md`, and
`docs/DEMO.md` record the version plan, evidence, and event walkthrough.
