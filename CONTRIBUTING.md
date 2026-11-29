# Contributing

This repository contains code, demos, notes, and resources for the OpenAI Codex
event in Hyderabad. Keep each contribution focused and include enough context for
another contributor to understand and verify it.

- Repository: <https://github.com/adarishashank/openai-codex-event-hyderabad>
- Default branch: `main`
- AI session tracking: Entire, with Codex hooks

## 1. Set up your checkout

Install Git, Codex, and the [Entire CLI](https://docs.entire.io/cli/installation).
The GitHub CLI (`gh`) is optional for opening pull requests from your terminal.

```sh
git clone https://github.com/adarishashank/openai-codex-event-hyderabad.git
cd openai-codex-event-hyderabad
git remote -v
entire version
entire status
```

If you already have a checkout, open that directory instead of cloning again.
On Apple Silicon Macs, if Homebrew installed Entire but your shell cannot find it,
add its binary directory to the current shell's search path:

```sh
export PATH="/opt/homebrew/bin:$PATH"
entire version
```

For a fresh clone, install the local Git and Codex hooks:

```sh
entire enable --agent codex
entire status
```

Tracked hook configuration does not itself approve Codex hooks or install Git
hooks in every clone. If Entire reports that Codex hooks need approval, open
`/hooks` in Codex, review the Entire commands, and approve the hooks you intend to
run. Follow any restart instructions shown by Codex. Check `entire status` again.

## 2. Create a branch

Begin with a clean working tree. Commit or otherwise preserve existing work
before switching branches.

```sh
git status --short --branch
git switch main
git pull --ff-only origin main
git switch -c docs/contributing-guide
```

Choose a descriptive branch name such as `feat/project-demo`, `fix/upload-error`,
or `docs/setup`. Use a new name for each contribution.

## 3. Work in an Entire-tracked Codex session

Describe the intended change, relevant constraints, and how success should be
checked. Entire records supported agent activity and links it to Git commits.

```sh
entire session current --json
entire checkpoint list --pending
```

When an agent runs `session current`, confirm that `resolution` is `caller-env`
or `ancestry` before treating the result as that agent's own session. From an
ordinary terminal, the command may return the most recent session instead.

If Entire reports no session state, investigate the hook setup before relying on
automatic recording. An enabled configuration alone is not proof of capture.

## 4. Review and validate your changes

```sh
git status --short
git diff --stat
git diff
git diff --check
```

Read new, untracked files too: they do not appear in a normal `git diff` until
staged. Run the checks relevant to what you changed. For documentation, verify
commands, paths, and links. For application code, run the project's documented
tests, lint, or build commands and exercise the affected workflow.

Ripple's application lives in `ripple/`. Run `npm test`, `npm run check`, and
`npm run build` from that directory for application changes. See its README for
setup. Do not claim a test passed unless you ran it.

Keep credentials and generated artifacts out of commits. The repository already
ignores `.env` files, dependency directories, and local Entire metadata. Review
session contents as well as source files before publishing.

## 5. Stage and commit

Stage the intended files explicitly, then inspect the exact staged patch:

```sh
git add CONTRIBUTING.md README.md
git diff --cached --stat
git diff --cached
git diff --cached --check
git commit -m "docs: add contribution and Entire workflow"
git log -1 --format=full
```

Replace the paths and message with those appropriate to your change. Suggested
commit prefixes are `feat:`, `fix:`, `docs:`, `refactor:`, and `test:`. Describe the
result, for example `fix: preserve uploaded filenames`.

For work captured by Entire, inspect the commit for an `Entire-Checkpoint:`
trailer and inspect the stored checkpoint:

```sh
entire checkpoint explain --commit HEAD --short
```

Let Entire generate checkpoint IDs and trailers. Do not invent them or bypass
the Git hooks with `--no-verify`.

## 6. Recover a session that was not captured

Entire can attach an existing agent transcript to a specific commit. Use the
actual Codex session ID, obtained from Codex or `CODEX_THREAD_ID` inside that
session. Inspect the command's preview first:

```sh
entire session attach YOUR_SESSION_ID --agent codex --commit HEAD
```

The preview explains the action and requests confirmation. In a noninteractive
agent terminal it exits without making changes. After the user agrees to the
exact action shown, an agent can rerun that command with `--force`.

- An unpushed commit without a checkpoint may be rewritten to add the trailer.
- An already-pushed commit is left unchanged; Entire records a separate link and
  may upload the checkpoint immediately under the automatic push policy.
- A commit that already has a checkpoint can have the session added to it.

Attaching stores the available session transcript, which can include earlier
conversation turns. Check the destination and scope before confirming.
After attachment, verify with `entire checkpoint explain --commit HEAD --short`.

## 7. Inspect the session upload and push

This repository is public. At the time this guide was written, Entire reports
`origin` as the checkpoint sync destination with automatic pushing enabled.
The separate `entire` Git remote does not by itself change that destination.
This repository uses the `git-branch` backend to publish session data on
`entire/checkpoints/v1`. Keep that checkpoint branch separate from `main`;
GitHub may suggest a pull request for it, but it does not need to be merged.
Check your own checkout's effective configuration:

```sh
entire status
entire checkpoint list --outgoing
```

Review each outgoing checkpoint with `entire checkpoint explain CHECKPOINT_ID`;
use `--full` when you need the conversation. Treat uploaded transcripts as
public when the checkpoint destination is this public repository. Entire's
secret redaction is best effort.

This repository includes an additional rule for Sites repository tokens in
`.entire/settings.json`. Keep it when updating configuration. Entire supports
[custom redaction rules](https://entire.com/blog/introducing-user-defined-redaction),
but still inspect the recorded content before uploading: provider formats change.

Push the branch once the code and session contents are ready to publish:

```sh
git push -u origin HEAD
git status --short --branch
entire checkpoint list --outgoing
```

With this checkout's automatic policy, Entire's pre-push hook uploads queued
checkpoints alongside the normal branch push. Inspect any errors and remaining
outgoing checkpoints; a successful source-code push alone does not establish
that the session uploaded. Resolve failures and retry through the supported
workflow rather than disabling the hook.

Finally, open the [Entire Sessions page](https://entire.com/gh/adarishashank/openai-codex-event-hyderabad/sessions)
and verify that the recorded conversation is visible.

## 8. Open a pull request

Open a pull request to `main` on GitHub, or use:

```sh
gh pr create --base main
```

Include the problem, resulting behavior, checks actually run, and the Entire
checkpoint ID or session link. Mention any remaining limitations. Request review
before merging, and preserve checkpoint trailers when editing commit messages.

For the installed CLI's exact commands and flags, use `entire agent-help`,
`entire agent-help session attach`, and `entire agent-help checkpoint`.
