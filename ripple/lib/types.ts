export type DocumentFile = { id: string; name: string; content: string };
export type ChangeStatus = "pending" | "accepted" | "rejected";
export type ProposedEdit = {
  id: string;
  fileId: string;
  title: string;
  before: string;
  after: string;
  reason: string;
  kind: "direct" | "dependent";
};
export type ValidatedEdit = ProposedEdit & { start: number; end: number; status: ChangeStatus };
export type Decision = { id: string; fileId: string; question: string; context: string };
export type Proposal = { summary: string; edits: ProposedEdit[]; decisions: Decision[] };
export type Analysis = {
  summary: string;
  edits: ValidatedEdit[];
  decisions: Decision[];
  warnings: string[];
  source: "sample" | "openai";
  request: string;
};
