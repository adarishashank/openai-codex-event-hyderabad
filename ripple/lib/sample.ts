import type { DocumentFile, Proposal } from "./types";

export const SAMPLE_REQUEST = "Move the workshop from Friday, 4 December at 4 PM to Monday, 7 December at 10 AM. Keep the same duration and venue.";

export const SAMPLE_FILES: DocumentFile[] = [
  {
    id: "agenda",
    name: "workshop-agenda.md",
    content: "# Build something that matters\n\nOpenAI community workshop · Hyderabad\n\nDate: Friday, 4 December 2026\nTime: 4:00 PM – 6:00 PM IST\nVenue: T-Hub, Hyderabad\n\n## The plan\n\n4:00 PM — Welcome and introductions\n4:15 PM — Build with the OpenAI API\n5:30 PM — Show, tell, and share\n6:00 PM — Wrap-up\n\n## Before we meet\n\n- Bring your laptop and an idea.\n- Catering confirmation is due Thursday, 3 December at noon.\n- Wi-Fi details will be shared at the venue.\n",
  },
  {
    id: "invitation",
    name: "invitation.txt",
    content: "Subject: Let's build together — Friday, 4 December\n\nHi everyone,\n\nYou're invited to our OpenAI community workshop on Friday, 4 December 2026, from 4:00 PM to 6:00 PM IST.\n\nWe'll meet at T-Hub, Hyderabad. Bring your laptop, an idea, and a little curiosity.\n\nSee you on Friday!\nThe community team\n",
  },
  {
    id: "calendar",
    name: "workshop.ics",
    content: "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Ripple//Community Workshop//EN\r\nCALSCALE:GREGORIAN\r\nBEGIN:VEVENT\r\nUID:community-workshop-20261204@ripple.example\r\nDTSTAMP:20261129T070000Z\r\nDTSTART:20261204T103000Z\r\nDTEND:20261204T123000Z\r\nSUMMARY:OpenAI community workshop\r\nLOCATION:T-Hub\\, Hyderabad\r\nDESCRIPTION:Bring your laptop and an idea.\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n",
  },
];

export const SAMPLE_PROPOSAL: Proposal = {
  summary: "Move the workshop to Monday morning. The agenda, invitation, and calendar need coordinated updates. One catering deadline needs your call.",
  edits: [
    { id: "agenda-date", fileId: "agenda", title: "Move the workshop date", before: "Date: Friday, 4 December 2026", after: "Date: Monday, 7 December 2026", reason: "Matches the new date in your request.", kind: "direct" },
    { id: "agenda-time", fileId: "agenda", title: "Keep the two-hour workshop", before: "Time: 4:00 PM – 6:00 PM IST", after: "Time: 10:00 AM – 12:00 PM IST", reason: "The start moves to 10 AM; the two-hour duration stays the same.", kind: "direct" },
    { id: "agenda-schedule", fileId: "agenda", title: "Shift the whole agenda", before: "4:00 PM — Welcome and introductions\n4:15 PM — Build with the OpenAI API\n5:30 PM — Show, tell, and share\n6:00 PM — Wrap-up", after: "10:00 AM — Welcome and introductions\n10:15 AM — Build with the OpenAI API\n11:30 AM — Show, tell, and share\n12:00 PM — Wrap-up", reason: "Session times follow the new start, with the original intervals preserved.", kind: "dependent" },
    { id: "invitation-subject", fileId: "invitation", title: "Update the subject line", before: "Subject: Let's build together — Friday, 4 December", after: "Subject: Let's build together — Monday, 7 December", reason: "The invitation subject should agree with the new date.", kind: "direct" },
    { id: "invitation-body", fileId: "invitation", title: "Update the invitation details", before: "on Friday, 4 December 2026, from 4:00 PM to 6:00 PM IST.", after: "on Monday, 7 December 2026, from 10:00 AM to 12:00 PM IST.", reason: "Keeps the date, time, and duration consistent with the agenda.", kind: "direct" },
    { id: "invitation-signoff", fileId: "invitation", title: "Catch the easy-to-miss sign-off", before: "See you on Friday!", after: "See you on Monday!", reason: "This casual day reference also depends on the workshop date.", kind: "dependent" },
    { id: "calendar-time", fileId: "calendar", title: "Move the calendar event", before: "DTSTART:20261204T103000Z\r\nDTEND:20261204T123000Z", after: "DTSTART:20261207T043000Z\r\nDTEND:20261207T063000Z", reason: "10 AM–noon IST is 04:30–06:30 UTC. The event ID and venue stay intact.", kind: "direct" },
  ],
  decisions: [{ id: "catering", fileId: "agenda", question: "Should the catering deadline move too?", context: "Catering confirmation is due Thursday, 3 December at noon. Your request doesn't specify a new deadline, so this stays unchanged." }],
};

export function isSampleBundle(files: DocumentFile[]) {
  return files.length === SAMPLE_FILES.length && SAMPLE_FILES.every(sample => files.some(file => file.id === sample.id && file.content === sample.content));
}
