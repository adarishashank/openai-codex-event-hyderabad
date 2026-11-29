# What Loop Radar does

Loop Radar turns exported coding sessions into a review queue of recurring shell-command failures. Select a pattern, inspect its attempts and source records, choose a next check, and export a handoff note. It is an independent Entire companion, built as a small prototype on 29 November 2026.

**Working app:** [Open Loop Radar](https://loop-radar-entire-hyderabad.training-cliffit.chatgpt.site). The published site is private and may require your account. **Source:** [feature branch](https://github.com/adarishashank/openai-codex-event-hyderabad/tree/feat/entire-loop-radar/loop-radar). The application behavior documented here is based on commit `f77e7d6a51682962c37028e5d20a49e74f404f2d`.

The useful question is: "What should I inspect before asking the agent to repeat this command?" A repeated failure is a review signal. It is not proof of wasted work, poor agent performance, or a permanent defect. Repeating a test after a meaningful edit may be necessary.

Entire already offers sessions, memory, search, Trails and repeated-work patterns in Brain. Loop Radar concentrates on exact shell failures, transparent counting, and a portable browser report. It does not claim that general pattern analysis is missing from Entire.

The walkthrough uses the bundled synthetic example. It covers all current controls, practical applications, the detector's limits, Brain setup, and a clearly labeled advanced roadmap. Proposed integrations are not represented as working features.

# Quick start

1. Open the app and load the demo. The demo contains **3 sessions, 17 shell results, 3 failure patterns, 6 repeat failures, and 63.5 seconds of recorded repeat runtime**. The interface rounds that duration to about 1m 4s; all six repeated failures have measured durations.
2. Select `npm test -- checkout`. Inspect the four failed attempts, expand their output, and find the later passing run.
3. Try the session selector and command/error search. Copy a review note, then export a Markdown report.
4. Import your own supported JSON or JSONL file. Inspect any coverage warnings before interpreting the totals.
5. Reload to clear imported data, or load the demo again. Imported sessions are kept in memory, not saved by the app.

To run the source locally, use Node.js 22 or newer. No package installation is required for the application itself.

```sh
git clone --branch feat/entire-loop-radar \
  https://github.com/adarishashank/openai-codex-event-hyderabad.git
cd openai-codex-event-hyderabad/loop-radar
npm test
npm run dev
```

Open the printed local address, normally `http://127.0.0.1:4391`. `dist/` is the authored application; there is no build step. The media tools have separate Python dependencies and are not required to use Loop Radar.

# Importing Entire sessions

For a local repository using the Git-branch checkpoint layout, run this from the Loop Radar directory:

```sh
node scripts/export-entire.mjs \
  --repo /path/to/repository \
  --out /tmp/loop-radar-sessions.json
```

Choose a new output path; the exporter refuses to overwrite a file. It first reads `refs/heads/entire/checkpoints/v1`, then falls back to the locally available `refs/remotes/origin/entire/checkpoints/v1`. An optional `--ref` selects another existing local ref. It reads at most 100 transcripts and caps the exported file at 10 MB. It does not fetch, upload, or execute transcript commands.

Import the resulting file through the file picker, drag-and-drop area, or paste dialog. The exported commands and output may contain sensitive project information; keep the file under your control.

Supported inputs are normalized Entire `transcript.jsonl`, supported raw Codex rollout JSONL, supported Claude Code JSONL, and the portable `loop-radar/v1` bundle. Raw Codex call results are joined by call identity, not adjacency. The parser reads explicit shell calls and results. It skips opaque JavaScript orchestration and reports incomplete coverage.

Limits: **10 MB per file; 20 files and 30 MB per import batch; 100 sessions per portable bundle; 50,000 records per session.** Large inputs must be split at valid session or record boundaries. A rendered chat transcript, HTML export or screenshot is not a supported log format.

The bundled Git exporter targets the branch layout. Newer Git-ref storage and hosted session collection require an adapter or an available transcript export. Do not treat a missing branch as evidence that no sessions exist. Live collection and an Entire API connector are not implemented in v1.

# Reading failure patterns

A pattern requires at least two explicit failures with the same exact trimmed command, repository/directory scope, and selected error signature. Arguments and quoting are not semantically normalized. When the working directory is absent, grouping stays within the session to reduce accidental cross-project matches.

The signature comes from a selected error line. Error, errno and fatal-style lines take priority over generic FAIL text; signatures are capped at 400 characters. This can miss related failures whose messages change, and it can group different underlying causes that emit the same message. Read the full context before acting.

**Status rules:** numeric exit code 0 is success, even when output mentions errors. A nonzero exit code is failure. An explicit error flag can identify failure when no numeric exit status is available. Missing status stays unknown and is excluded from failure counts.

**Repeat count:** a pattern with four failed attempts contributes three repeats, because its first occurrence is excluded. **Recorded repeat runtime:** add only the known durations of those three repeats. In the checkout demo, 18.1 + 17.9 + 18.2 = **54.2 seconds**. The other two patterns contribute 2.2 and 7.1 seconds, for 63.5 seconds overall.

Runtime is neither total elapsed time nor money, token cost, productivity gain or estimated savings. Concurrent command durations can overlap. Missing durations remain unmeasured; the measured/total coverage indicator explains the completeness of the metric.

Patterns are ranked by repeat count, then recorded repeat duration. A later pass requires the same command and scope with a timestamp after the last matching failure. Missing or invalid timestamps prevent that conclusion. A later pass does not identify the causal fix or prove permanent resolution.

# Every current feature

| Feature | What it does |
| --- | --- |
| Demo and example download | Provides a labeled synthetic dataset for learning and schema reference. |
| File, multi-file, drop and paste import | Parses supported JSON/JSONL within the documented limits. |
| Coverage messages | Flags skipped tool shapes, missing identity and other interpretation limits. |
| Session filter | Recomputes the analysis for the selected session scope. |
| Command/error search | Filters visible pattern cards. It does not restrict report export. |
| Summary metrics | Shows pattern count, repeated failures and measured repeat runtime. |
| Ranked pattern cards | Presents commands, error signatures and review signals. |
| Attempt inspector | Shows failures and a qualifying later pass, timestamps, duration and source records. |
| Expandable output | Shows evidence, with long previews truncated at 8,000 characters. |
| Entire source links | Allows supplied HTTPS links on the exact entire.com or entire.io host. |
| Suggested next check | Uses deterministic error categories, not an LLM or automatic repair. |
| Copy controls | Copies a command or review note; never executes it. |
| Markdown export | Downloads an evidence report for the selected session scope. |
| Reset and reload | Clears the working dataset; reloading does not retain imported logs. |

Stable session and event IDs deduplicate overlapping checkpoint exports. Raw inputs without identity receive separate session identities and a warning. Preserve IDs when producing a portable bundle; reusing an ID for different work can hide evidence, while changing IDs can double-count it.

# Practical applications

**Repeated test failures.** Find a recurring assertion, read the failure output, and inspect edits between attempts in the repository or Entire session. Narrow the next test to the relevant case. The app does not currently inspect code diffs, so it cannot distinguish a useful retry from an unchanged retry by itself.

**Preview-server problems.** For an address-in-use failure, inspect the existing listener and the project's port configuration. Decide whether to use a different port or stop a process you own. Loop Radar suggests a check; it does not stop processes.

**Dependency and path problems.** A repeated missing-module or file error points you toward the selected environment, working directory, manifest and dependency installation. Confirm those before changing application logic. The tool cannot infer which package manager or environment is authoritative.

**Permissions, sandbox and network failures.** Review access scope and network reachability when the same command repeatedly fails for those reasons. These messages can arise outside the code under test. The app cannot grant permissions or distinguish every remote-service outage from a local connectivity issue.

**Agent handoff and onboarding.** Combine supported exports with stable identities, inspect a pattern across sessions, and share a concise Markdown note. The next developer gets the command, error signature and evidence locations. A manual note can be used alongside Entire Search, a Trail or a reviewed Brain memory.

**Team retrospectives.** Review recurring setup problems and decide whether documentation or development scripts should change. Do not rank people or agents by failure counts: workload, task complexity, partial capture and valid retries make those comparisons unreliable.

Suggested review note: "Command and scope; repeated error; affected attempts; measured-duration coverage; relevant changes between attempts; one next check; outcome after verification." Add your assessment of intervening changes manually in v1.

# Architecture and data format

The data path is: **file/paste -> parse -> normalize shell results -> deduplicate -> group failures -> rank -> inspect/export**. `dist/engine.mjs` contains parsing, detection, suggestions and report generation. `dist/app.mjs` controls the interface; `dist/demo.mjs` supplies synthetic data. The Git exporter is a separate local Node script.

The app has no backend, transcript upload endpoint, telemetry, model call or persistent dataset store. Imported commands are data, never instructions to execute. Browser-local handling does not redact secrets. Copied notes and exported reports can still contain sensitive details. The hosted website is fetched normally; that is separate from transmitting imported transcripts.

Use this portable example, then add at least one more matching failure to create a pattern:

```json
{
  "format": "loop-radar/v1",
  "repo": "owner/repo",
  "sessions": [{
    "id": "session-123",
    "title": "Checkout debugging",
    "agent": "Codex",
    "source": "checkpoint export",
    "events": [{
      "id": "call-001",
      "timestamp": "2026-11-29T08:00:00Z",
      "command": "npm test -- checkout",
      "cwd": "/workspace/storefront",
      "exitCode": 1,
      "durationMs": 18400,
      "sourceRecord": 42,
      "output": "Error: Expected 49.00, received 54.00"
    }]
  }]
}
```

Use stable session/event IDs, ISO timestamps, numeric exit codes and nonnegative measured durations in milliseconds. `isError: true` is an alternative failure signal when numeric status is absent. A session may include `url` with a trusted Entire HTTPS source link. Missing duration is unknown; do not replace it with a fabricated estimate.

Validation for the application baseline: 14 automated tests passed. A real local export was parsed with 118 shell results, 19 failures, one pattern and one repeat; all durations in that export were unmeasured. Those are aggregate validation results, not video data. Browser appearance was inspected, but a complete click-by-click browser acceptance run was not completed. The video is an animated explanation, not evidence of end-to-end UI testing.

# Troubleshooting

| Symptom | Check and response |
| --- | --- |
| No patterns | Confirm two explicit failures share command, scope and signature. One failure is not a pattern. |
| Unknown status | Supply the real numeric exit code or explicit error flag; do not infer failure from scary wording alone. |
| Zero measured runtime | Check duration coverage. Zero measured duration does not mean the commands were instantaneous. |
| A later pass is absent | Verify timestamps, exact command and scope. A pass before the final failure does not qualify. |
| Apparently duplicate attempts | Preserve stable session/call IDs. Review identity warnings and overlapping exports. |
| Related failures split apart | Arguments, quoting or error signatures may differ. Semantic grouping is not implemented. |
| Unsupported tools warning | Export explicit shell results; opaque orchestrator source is intentionally not executed or mined. |
| Invalid JSON/JSONL | Use the structured export, not the rendered conversation. Check the reported record. |
| File too large | Split into valid smaller bundles within all file/session/record limits. |
| Git checkpoint ref missing | Check the repository's storage layout and available local refs. The exporter does not fetch. |
| Clipboard fails | Browser clipboard permission or secure-context requirements may apply; use Markdown export. |
| Search and export differ | Export honors the session selector, but not the command/error search. |

To report a reproducible bug, create a small synthetic input with the same structure and expected count. Include the application revision and parsing warning. Do not attach private transcripts unnecessarily.

# Entire features to use alongside Loop Radar

The comparison was checked against public documentation and the installed CLI on 29 November 2026. The initial public-site scrape was bounded: four pages with URLs, titles, headings and feature-term counts. It was not an exhaustive crawl of every page or authenticated feature. Absence from those pages is not proof of product absence.

| Existing Entire capability | Use it for | Loop Radar's complementary role |
| --- | --- | --- |
| Sessions and checkpoints | Recover tool calls, timeline and code-linked history. | Rank exact repeated shell failures across imported evidence. |
| Search | Find code, commits and sessions surrounding a problem. | Start with a concrete command/error to investigate. |
| Brain memory | Reuse reviewed project decisions and lessons across agents. | Provide evidence for a lesson a person decides to retain. |
| Brain patterns | Inspect repeated work across task, procedure, risk, practice and theme categories. | Focus on explicit exit-status failures and transparent per-command counting. |
| Trails and gates | Connect intent, implementation and review. | Supply a manually reviewed failure note to the broader workflow. |
| Dispatches | Summarize and share repository activity. | Supply a narrow diagnostic report rather than another general activity summary. |

Primary references: [Sessions](https://docs.entire.com/guides/sessions/sessions-in-entire-com), [Search](https://docs.entire.com/guides/search/overview), [Brain](https://docs.entire.com/guides/brain/overview), [Trails](https://docs.entire.com/guides/trails/overview), [Dispatches](https://docs.entire.com/guides/dispatches/overview). Brain patterns were also verified with `entire brain patterns --help` on Brain v0.5.1. Broader feature availability may change.

## Your requested Brain setup

The screenshot's setup is complete for `adarishashank/openai-codex-event-hyderabad`. Entire CLI 0.13.5 already had Brain v0.5.1 and Graph v0.6.0 installed, so reinstallation was unnecessary. Setup built the local indexes; connect bound the hosted repository. A status check outside the sandbox reported **connected, synced, 10 distilled facts from 2 sessions, and a running launchd watcher**. This describes the observed state; it does not imply every fact was created by this task.

```sh
entire plugin install brain   # only if the plugin is missing
entire brain setup
entire brain connect
entire brain status --json
entire brain patterns --json
```

Setup generated `.entire/agent-guide.md`, `AGENTS.md`, `CLAUDE.md` and Claude hook configuration in the working repository. These setup changes were left available for review. Brain's index also reported an existing parse warning in `ripple/components/ripple-workspace.tsx` and excluded uncommitted changes from its committed-tree index. Connection and sync succeeded despite those coverage limits. The unrelated Ripple source was not changed for this task.

Brain setup may offer historical distillation; agent-backed distillation can spend model tokens. Review its prompts and documented flags for your environment. Loop Radar itself neither calls Brain nor starts distillation.

# Recommended roadmap

**First priority: a change-aware retry timeline.** Attach the commit/diff or environment change between attempts. Show "code changed", "configuration changed", "no recorded change" or "context unavailable", with links to evidence. Keep uncertainty visible: an unrecorded external change is still possible. This gives the current detector a more useful review context without claiming to prove causality.

**Second: a read-only Entire adapter.** Let the user select a repository and time range, import supported session records, preserve identity and source links, and show coverage. Handle pagination, limits, auth expiry and storage-version differences explicitly. Keep credentials outside static client bundles. This requires implementation and API validation; it is not part of v1.

**Third: a reviewed memory or Trail note.** Draft a lesson from a selected pattern and a developer-confirmed resolution. Show the exact destination and text before writing. Retain evidence links and let the user edit the draft. Use Entire's existing memory and review surfaces instead of a competing store.

Later candidates include a user-curated false-positive list, optional command normalization with visible merge explanations, export redaction preview, and regression tests against anonymized fixtures. Team-wide trends need capture-coverage measures before comparisons become meaningful.

For one small follow-up build, a **change-context annotation** is a practical first slice: manually mark each retry as code change, environment change, deliberate verification or unknown, and include that annotation in the report. Automatic diff ingestion can follow. This is a proposed scope, not a delivery-time guarantee.

Acceptance checks for the next feature should cover valid retries after edits, unchanged repeated failures, missing change context, conflicting evidence, and stable source links. Keep automatic remediation out until the user can inspect and approve a concrete action.

# Video and model guide

The delivery contains a chaptered 1080p MP4 with animated diagrams, a synthetic dashboard demonstration, an attempt timeline, terminal instructions, embedded readable captions, and a clearly labeled roadmap. Separate narration, SRT/VTT captions, the source script and generation code are included for revision. The exact chapter times are in `Video-Chapters.txt`.

**Narration:** `en-IN-NeerjaExpressiveNeural`, warm Indian English, slightly slowed for clarity. Speech is generated through Microsoft's online service using the open-source [edge-tts client](https://github.com/rany2/edge-tts). The neural voice model itself is not supplied as an open-source model. Only the authored explanatory script is sent for synthesis, not imported project sessions.

**Whisper:** local speech recognition and caption timing, not text-to-speech. The official `tiny.en` and `base.en` checkpoints were downloaded. Tiny is used for a smoke transcription; Base supplies word timestamps for the full narration. The authored script is aligned to those timestamps so captions retain correct product names and technical terms. Raw recognition results and alignment coverage remain in the QA folder.

Official SHA-256 values, verified after download:

```text
tiny.en
d3dd57d32accea0b295c96e26691aa14d8822fac7d9d27d5dc00b4ca2826dd03
base.en
25a8566e1d0c1e2231d1c762132cd20e0f96a85d16145c3a00adf5d1ac670ead
```

The models are approximately 72 MB and 139 MB. They are saved locally under the deliverables `models/` directory, outside the tracked source. The [Whisper repository](https://github.com/openai/whisper) documents the MIT license, model options and usage; the [model registry](https://github.com/openai/whisper/blob/main/whisper/__init__.py) supplies the official download URLs and hashes.

To reproduce the media, create a Python 3.12 environment and install the pinned dependencies in `media/requirements.txt`. See `media/README.md` for downloads, prerequisites and the commands for audio, captions, video and PDF. The renderer uses macOS Arial fonts by default; choose suitable local font paths on other operating systems. Voice generation needs network access; recognition and rendering run locally after dependencies and models are present.

# References

All external product descriptions are dated 29 November 2026. The roadmap is our recommendation, not an Entire announcement or guarantee of uniqueness.

- [Loop Radar source and tests](https://github.com/adarishashank/openai-codex-event-hyderabad/tree/feat/entire-loop-radar/loop-radar): current implementation and behavioral evidence.
- [Entire homepage](https://entire.com/): product overview.
- [Entire session documentation](https://docs.entire.com/guides/sessions/sessions-in-entire-com): session inspection.
- [Entire Brain overview](https://docs.entire.com/guides/brain/overview): shared memory and setup.
- [Entire Search overview](https://docs.entire.com/guides/search/overview): code and development-history search.
- [Entire Trails overview](https://docs.entire.com/guides/trails/overview): intent, implementation and review.
- [Entire Dispatches overview](https://docs.entire.com/guides/dispatches/overview): activity summaries.
- Installed CLI evidence: `entire brain patterns --help`, `entire brain status --json`, Brain v0.5.1 and Entire CLI 0.13.5.
- [OpenAI Whisper](https://github.com/openai/whisper): open-source speech recognition.
- [Whisper model registry](https://github.com/openai/whisper/blob/main/whisper/__init__.py): checkpoint URLs and hashes.
- [edge-tts](https://github.com/rany2/edge-tts): client for online neural speech synthesis.
