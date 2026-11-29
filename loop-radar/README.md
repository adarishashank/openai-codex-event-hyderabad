# Loop Radar

**Find recurring failed commands in Entire sessions, then inspect the evidence before retrying.**

A small independent companion for Entire. Browser-only, no dependencies, no API
key, no transcript uploads. The starting dataset is clearly labeled synthetic.

## Run

```sh
cd loop-radar
npm test
npm run dev
```

Open the URL printed by the server (default `http://127.0.0.1:4391`).
Use Import sessions to load JSON/JSONL or paste an export. Select a pattern to
expand each failed attempt, check for a later pass, and copy a suggested next
check. Filter by session or command. Export report downloads Markdown for the
selected session scope; the text search does not restrict the report.

## Bring an Entire repository

For repositories using Entire's Git-branch checkpoint storage:

```sh
node scripts/export-entire.mjs --repo /path/to/repo --out /tmp/sessions.json
```

The exporter reads `refs/heads/entire/checkpoints/v1`, falling back to the local
`refs/remotes/origin/entire/checkpoints/v1`. It does not fetch, upload, execute
transcript commands, or overwrite existing files. Pass `--ref` to choose an
existing local ref. Import the resulting file into the dashboard. It contains
shell commands and their output, which can include sensitive project data.

The app also accepts normalized Entire `transcript.jsonl`, raw Codex rollout
JSONL, and Claude Code JSONL. This MVP reads explicit shell tool calls only.
Opaque JavaScript orchestration calls are skipped and reported; it never executes
their input. Entire's newer ref-storage backends may require downloading a
transcript from the web UI rather than using this legacy branch exporter.

## Portable JSON format

```json
{
  "format": "loop-radar/v1",
  "repo": "owner/repo",
  "sessions": [{
    "id": "stable-session-id",
    "title": "Fix checkout",
    "agent": "Codex",
    "events": [{
      "id": "stable-call-id",
      "timestamp": "2026-11-29T08:00:00Z",
      "command": "npm test",
      "cwd": "/workspace/project",
      "exitCode": 1,
      "durationMs": 2000,
      "output": "Error: expected 200, received 500"
    }]
  }]
}
```

`exitCode`, `durationMs`, and `timestamp` may be absent. Missing status is unknown,
not a failure. An explicit `isError: true` also counts as a failure. Missing
runtime stays unmeasured. Stable session and event IDs deduplicate overlapping
checkpoint exports. Each file is limited to 10 MB, with 20 files / 30 MB per import.

## What detection means

- Two or more failures with the exact trimmed command, same directory/repository
  scope, and same first error line form a pattern. Commands are not semantically
  normalized; differences in quoting or arguments stay separate.
- Where cwd is missing, grouping stays inside the session.
- A later pass is a successful run of the same command/scope with a recorded
  timestamp after the final failure. This is evidence of a later pass, not proof
  that a specific change fixed the issue or that it will stay fixed.
- Repeat runtime sums known command durations after each pattern's first failure.
  It is neither time saved nor a token/cost estimate. Parallel times may overlap.
- Retries after legitimate edits can match. The tool highlights candidates for
  human inspection; it does not claim to establish wasted effort or agent quality.
- No server, telemetry, storage, API keys, automatic command execution, or
  automatic instruction-file changes. Reloading clears imported data.

## Research

See [research/FEATURE.md](research/FEATURE.md). Reproduce the limited public-site
scrape with `node scripts/scrape-entire.mjs`. It records headings and source URLs.

## Guide and video

Read the [complete guide](docs/COMPLETE-GUIDE.md) for every current feature,
import formats, practical uses, Brain setup, troubleshooting and a clearly
separated roadmap. The [media guide](media/README.md) explains how to regenerate
the animated walkthrough, Indian English narration, local Whisper captions and
PDF. Media generation has separate optional Python dependencies; the app remains
dependency-free. Generated media, private exports and model weights are not
committed to this repository.

## Publish

`dist/` is the authored static application (no build step). The tracked
`.openai/hosting.json` identifies the private Sites project. The test suite covers
the import/detection boundaries. Publication uses the Sites source workflow.
