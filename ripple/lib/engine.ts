import type { DocumentFile, Proposal, ValidatedEdit, Analysis } from "./types";
import { parseCalendar, validateCalendarChange } from "./calendar.ts";

export const MAX_FILES = 12;
export const MAX_FILE_BYTES = 80_000;
export const MAX_BUNDLE_BYTES = 240_000;
const encoder = new TextEncoder();

export function validateFiles(files: DocumentFile[]): string[] {
  const issues: string[] = [];
  if (!files.length || files.length > MAX_FILES) issues.push(`Add between 1 and ${MAX_FILES} files.`);
  const ids = new Set<string>();
  const names = new Set<string>();
  let bytes = 0;
  for (const file of files) {
    if (!/\.(txt|md|ics)$/i.test(file.name) || /[\/\\\x00-\x1f]/.test(file.name) || file.name.length > 160) issues.push(`Unsupported filename: ${file.name.slice(0, 160)}`);
    if (!file.content.trim()) issues.push(`${file.name} is empty.`);
    if (file.content.includes("\0")) issues.push(`${file.name} contains binary content.`);
    if (file.name.toLowerCase().endsWith(".ics")) {
      try { parseCalendar(file.content); } catch (error) { issues.push(`${file.name}: ${error instanceof Error ? error.message : "Invalid calendar."}`); }
    }
    const size = encoder.encode(file.content).length;
    if (size > MAX_FILE_BYTES) issues.push(`${file.name} exceeds 80 KB.`);
    bytes += size;
    if (ids.has(file.id) || names.has(file.name.toLowerCase())) issues.push("Each file must have a unique name and ID.");
    ids.add(file.id); names.add(file.name.toLowerCase());
  }
  if (bytes > MAX_BUNDLE_BYTES) issues.push("The bundle exceeds 240 KB.");
  return issues;
}

export function validateProposal(proposal: Proposal, files: DocumentFile[], request: string, source: Analysis["source"]): Analysis {
  const edits: ValidatedEdit[] = [];
  const warnings: string[] = [];
  const ids = new Set<string>();
  for (const candidate of proposal.edits) {
    const file = files.find(f => f.id === candidate.fileId);
    if (!file || !candidate.before || candidate.before === candidate.after || ids.has(candidate.id)) {
      warnings.push(`An invalid proposal was excluded: ${candidate.title}.`); continue;
    }
    const start = file.content.indexOf(candidate.before);
    if (start < 0 || file.content.indexOf(candidate.before, start + 1) !== -1) {
      warnings.push(`“${candidate.title}” needs a unique, exact match in ${file.name}. It was excluded.`); continue;
    }
    const end = start + candidate.before.length;
    if (edits.some(edit => edit.fileId === candidate.fileId && start < edit.end && end > edit.start)) {
      warnings.push(`“${candidate.title}” overlaps another edit and was excluded.`); continue;
    }
    ids.add(candidate.id);
    edits.push({ ...candidate, start, end, status: "pending" });
  }
  const invalidCalendarIds = new Set<string>();
  for (const file of files.filter(f => f.name.toLowerCase().endsWith(".ics"))) {
    try { validateCalendarChange(file.content, applyEdits(file, edits.map(e => ({ ...e, status: "accepted" })))); }
    catch (error) { invalidCalendarIds.add(file.id); warnings.push(`${file.name}: ${error instanceof Error ? error.message : "Calendar validation failed."} Its edits were excluded.`); }
  }
  const validated = edits.filter(e => !invalidCalendarIds.has(e.fileId));
  const decisionIds = new Set<string>();
  const decisions = proposal.decisions.filter(d => {
    if (!files.some(f => f.id === d.fileId) || decisionIds.has(d.id)) return false;
    decisionIds.add(d.id); return true;
  });
  // A conservative second pass catches unchanged deadlines the model may omit.
  // It asks a question; it never guesses a replacement date.
  const scheduleChanged = validated.some(e => /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|\d{8}T\d{6}Z?)\b/i.test(e.before + " " + e.after));
  if (scheduleChanged) {
    for (const file of files) {
      file.content.split(/\r?\n/).forEach((rawLine, index) => {
        const line = rawLine.trim().replace(/^[-*]\s+/, "");
        if (!/\b(?:deadline|due|rsvp|confirmation)\b/i.test(line) || !line) return;
        const wasChanged = validated.some(e => e.fileId === file.id && e.before.includes(line) && !e.after.includes(line));
        const alreadyFlagged = decisions.some(d => d.fileId === file.id && (d.context.includes(line) || line.includes(d.context)));
        if (!wasChanged && !alreadyFlagged && decisions.length < 20) decisions.push({ id: `deadline-${file.id}-${index}`, fileId: file.id, question: "Does this deadline need to move too?", context: line });
      });
    }
  }
  return { summary: proposal.summary, edits: validated, decisions, warnings, source, request };
}

export function applyEdits(file: DocumentFile, edits: ValidatedEdit[]): string {
  let content = file.content;
  const selected = edits.filter(e => e.fileId === file.id && e.status === "accepted").sort((a, b) => b.start - a.start);
  let boundary = file.content.length;
  for (const edit of selected) {
    if (edit.end > boundary || file.content.slice(edit.start, edit.end) !== edit.before) throw new Error(`The edits for ${file.name} no longer match the original. Analyze again.`);
    content = content.slice(0, edit.start) + edit.after + content.slice(edit.end);
    boundary = edit.start;
  }
  return content;
}

export function validateSelection(files: DocumentFile[], edits: ValidatedEdit[]): string[] {
  const errors: string[] = [];
  for (const file of files) {
    try {
      const updated = applyEdits(file, edits);
      if (file.name.toLowerCase().endsWith(".ics")) validateCalendarChange(file.content, updated);
    } catch (error) { errors.push(`${file.name}: ${error instanceof Error ? error.message : "Invalid edit selection."}`); }
  }
  return errors;
}
