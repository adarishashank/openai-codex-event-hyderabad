import type { DocumentFile, Proposal, ValidatedEdit, Analysis } from "./types";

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
  return { summary: proposal.summary, edits, decisions: proposal.decisions.filter(d => files.some(f => f.id === d.fileId)), warnings, source, request };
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
