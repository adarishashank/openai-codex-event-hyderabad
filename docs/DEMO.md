# Ripple: the 60-second demo

1. Open Ripple. The agenda, invitation, and calendar are already loaded.
2. Say: **“One date changed. Now three files disagree.”**
3. Read the request: move Friday at 4 PM to Monday at 10 AM; keep the venue and duration.
4. Use **Live AI → Find affected details** for a real model call, or
   **Sample → See the ripple effect** for the explicitly labeled prepared demo.
5. Show the agenda times, invitation sign-off, and calendar's UTC conversion.
6. Point out the catering deadline: **“Ripple asks about this instead of guessing.”**
7. Choose **Keep original**, then **Accept all pending**. Open a file preview.
8. Export the bundle. It contains the three updated files and a review report.

The closing line: **“One change. Every affected file. You stay in control.”**

For a second run, upload `.txt`, `.md`, or `.ics` files. The app switches to Live AI.
Use specific dates and years. Changing the request or bundle resets the review,
so old approvals cannot apply to new source content.

AI can miss dependencies. Review the result before sharing. Recurring calendar
date changes require a calendar application and are excluded from this prototype.

## Validation evidence

- Real OpenAI request succeeded against the sample bundle.
- Calendar UTC conversion and source matching passed deterministic validation.
- ZIP contents and CRCs were checked with Python's independent `zipfile` reader.
- See `BUILD_LOG.md` for the actual checks, versions, and session checkpoints.
