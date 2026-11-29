# Why Loop Radar

Research date: 2026-11-29. This is a bounded 30-minute prototype, not a claim of
global product novelty or an official Entire integration.

Entire already covers code hosting, session capture, shared memory, code/session
search, Trails with review gates, and team updates. The installed Brain v0.5.1
also exposes `entire brain patterns` for repeated work (task, procedure, risk,
practice and theme). Building general pattern analysis, another transcript viewer
or another handoff summary would overlap existing functionality.

| Public source inspected | Documented capability | Opportunity used here |
| --- | --- | --- |
| [Entire homepage](https://entire.com/) | Git hosting, Trails, continuous memory, search, CI | Complement the existing system of record |
| [Sessions](https://docs.entire.com/guides/sessions/sessions-in-entire-com) | Timelines, tool calls, filters, duration, token metadata | Aggregate recurring command failures across exports |
| [Dispatches](https://docs.entire.com/guides/dispatches/overview) | Shareable summaries of sessions and commits | Produce a precise failure-pattern report |
| [Continuous Memory](https://docs.entire.com/guides/brain/overview) | Reuse decisions and lessons across agents | Show the command-level evidence for a potential lesson |

The bounded four-page scrape did not establish product-wide feature absence.
Loop Radar's narrower opportunity is a browser-local exact-shell-failure queue,
transparent repeat counts, attempt evidence and portable reports. Its distinction
is this workflow, not a claim that Entire lacks pattern analysis. See the
[complete guide](../docs/COMPLETE-GUIDE.md) for the updated comparison and roadmap.

## Demo

“Our agent ran the same failing checkout test four times. Here are the attempts,
the recorded runtime of the repeats, and the later passing run. Another command
kept failing because its port was already in use. Check the environment before
asking the agent to edit the application again.”

## Scope

Import → group explicit failures → inspect attempts → show a suggested next
check → export a review note. Pure deterministic analysis. No model/API setup.

This fits a short event build because Entire supplies the history. The new value
is turning that history into a focused diagnostic queue. Live collection,
automated fixes, semantic grouping, price estimates, and team dashboards are out
of scope for v1.
