import { applyEdits, validateFiles, validateSelection } from "./engine.ts";
import { createZip } from "./zip.ts";
import type { Analysis, DocumentFile } from "./types";

export function exportBundle(files: DocumentFile[], analysis: Analysis, keptDecisions: string[] = []) {
  const problems = [...validateFiles(files), ...validateSelection(files, analysis.edits)];
  if (problems.length) throw new Error(problems.join(" "));
  const accepted = analysis.edits.filter(edit => edit.status === "accepted");
  const report = [
    "# Ripple review report", "", `Generated: ${new Date().toISOString()}`, "",
    `Analysis: ${analysis.source === "sample" ? "Curated sample demo (no AI call)" : "OpenAI"}`, "",
    "## Change request", "", analysis.request, "", "## Outcome", "",
    `${accepted.length} accepted edits. ${analysis.edits.filter(e => e.status === "pending").length} pending. ${analysis.edits.filter(e => e.status === "rejected").length} skipped.`, "",
    "Only accepted edits are applied. Pending and skipped edits retain their original text.",
    "Original files on your device were not modified. Review this bundle before sharing.", "",
    "## Accepted edits", "",
    ...accepted.map(edit => `- ${files.find(file => file.id === edit.fileId)?.name}: ${edit.title}. ${edit.reason}`), "",
    "## Decisions", "",
    ...(analysis.decisions.length ? analysis.decisions.map(decision => `- ${keptDecisions.includes(decision.id) ? "Kept original by user" : "Unresolved; original retained"}: ${decision.question}\n  ${decision.context}`) : ["No decisions were flagged. This does not guarantee the bundle has no other dependencies."]), "",
    "## Validation warnings", "", ...(analysis.warnings.length ? analysis.warnings.map(warning => `- ${warning}`) : ["No patch or calendar validation warnings."]), "",
    "## Review status by edit", "", ...analysis.edits.map(edit => `- [${edit.status}] ${files.find(file => file.id === edit.fileId)?.name}: ${edit.title}`), "",
  ].join("\n");
  let reportName = "ripple-review.md";
  let suffix = 2;
  while (files.some(file => file.name.toLowerCase() === reportName.toLowerCase())) reportName = `ripple-review-${suffix++}.md`;
  const entries = [...files.map(file => ({ name: file.name, content: applyEdits(file, analysis.edits) })), { name: reportName, content: report }];
  return { bytes: createZip(entries), entries, reportName };
}
