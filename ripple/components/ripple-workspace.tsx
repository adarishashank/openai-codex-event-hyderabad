"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, AlertCircle, Check, CheckCheck, CircleHelp, Download, FileText, CalendarDays, FolderOpen, GitBranch, Layers3, LoaderCircle, LockKeyhole, Plus, RotateCcw, ScanLine, Settings2, ShieldCheck, Sparkles, Upload, X } from "lucide-react";
import { SAMPLE_FILES, SAMPLE_PROPOSAL, SAMPLE_REQUEST, isSampleBundle } from "@/lib/sample";
import { applyEdits, MAX_FILES, validateFiles, validateProposal, validateSelection } from "@/lib/engine";
import { exportBundle } from "@/lib/export";
import type { Analysis, ChangeStatus, DocumentFile } from "@/lib/types";

const SESSION_URL = "https://entire.com/gh/adarishashank/openai-codex-event-hyderabad/session/01a225ff-a323-7451-8e29-b49daac3bd83";

function FileIcon({ name, size = 20 }: { name: string; size?: number }) {
  return name.toLowerCase().endsWith(".ics") ? <CalendarDays size={size} /> : <FileText size={size} />;
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="modal" onCancel={onClose} aria-label={title}>
    <div className="modal-heading"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20} /></button></div>
    {children}
  </dialog>;
}

export default function RippleWorkspace() {
  const [files, setFiles] = useState<DocumentFile[]>(SAMPLE_FILES.map(file => ({ ...file })));
  const [request, setRequest] = useState(SAMPLE_REQUEST);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [mode, setMode] = useState<"sample" | "openai">("sample");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeFile, setActiveFile] = useState("all");
  const [preview, setPreview] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [help, setHelp] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [serverReady, setServerReady] = useState(false);
  const [keptDecisions, setKeptDecisions] = useState<string[]>([]);
  const [history, setHistory] = useState<{ analysis: Analysis; decisions: string[] }[]>([]);
  const [dragging, setDragging] = useState(false);
  const [exported, setExported] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const requestInput = useRef<HTMLTextAreaElement>(null);
  const reviewRef = useRef<HTMLElement>(null);

  useEffect(() => { fetch("/api/analyze").then(r => r.json()).then(data => setServerReady((data as { configured?: boolean }).configured === true)).catch(() => {}); }, []);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(""), 6500); return () => clearTimeout(timer); }, [notice]);
  const accepted = analysis?.edits.filter(e => e.status === "accepted").length ?? 0;
  const pending = analysis?.edits.filter(e => e.status === "pending").length ?? 0;
  const unresolved = analysis ? analysis.decisions.length - keptDecisions.length : 0;
  const affected = new Set(analysis?.edits.map(e => e.fileId)).size;
  const visibleEdits = analysis?.edits.filter(e => activeFile === "all" || e.fileId === activeFile) ?? [];
  const sampleBundle = isSampleBundle(files);
  const previewFile = files.find(file => file.id === preview);

  function resetReview() { setAnalysis(null); setKeptDecisions([]); setHistory([]); setError(""); setNotice(""); setExported(false); }
  function loadSample() {
    setFiles(SAMPLE_FILES.map(file => ({ ...file }))); setRequest(SAMPLE_REQUEST); setMode("sample"); setActiveFile("all"); resetReview();
    setNotice("Sample bundle loaded. Run the demo to see the ripple effect.");
  }
  async function importFiles(list: FileList | File[]) {
    setError("");
    try {
      const selected = Array.from(list);
      if (selected.length > MAX_FILES || selected.some(file => file.size > 80_000)) throw new Error("Choose up to 12 files, each smaller than 80 KB.");
      const decoder = new TextDecoder("utf-8", { fatal: true });
      const imported = await Promise.all(selected.map(async file => ({ id: crypto.randomUUID(), name: file.name, content: decoder.decode(await file.arrayBuffer()) })));
      const next = sampleBundle ? imported : [...files, ...imported];
      const issues = validateFiles(next);
      if (issues.length) throw new Error(issues.join(" "));
      setFiles(next); setMode("openai"); setActiveFile("all"); resetReview(); setNotice(`${imported.length} file${imported.length === 1 ? "" : "s"} added. Describe what changed.`);
      if (sampleBundle) setRequest("");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "These files could not be read as UTF-8 text."); }
    if (fileInput.current) fileInput.current.value = "";
  }
  async function analyze() {
    setError(""); setNotice("");
    const issues = validateFiles(files);
    if (issues.length) { setError(issues.join(" ")); return; }
    if (!request.trim()) { setError("Tell Ripple what changed first."); requestInput.current?.focus(); return; }
    setBusy(true);
    try {
      let result: Analysis;
      if (mode === "sample") {
        if (!sampleBundle || request !== SAMPLE_REQUEST) throw new Error("The demo uses the original sample files and request. Switch to Live AI for your own changes.");
        result = validateProposal(SAMPLE_PROPOSAL, files, request, "sample");
      } else {
        const response = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json", ...(apiKey ? { "X-Ripple-Key": apiKey } : {}) }, body: JSON.stringify({ files, request }), signal: AbortSignal.timeout(65_000) });
        const payload = await response.json() as Analysis & { error?: string };
        if (!response.ok) throw new Error(payload.error || "Analysis could not complete. Please try again.");
        result = payload;
      }
      setAnalysis(result); setHistory([]); setKeptDecisions([]); setActiveFile("all");
      setExported(false);
      setNotice(`${result.edits.length} validated edits found. Your originals are unchanged.`);
    } catch (caught) { setError(caught instanceof Error && caught.name === "TimeoutError" ? "Analysis took too long. Try a smaller bundle or retry." : caught instanceof Error ? caught.message : "Something went wrong. Your originals are safe."); }
    finally { setBusy(false); }
  }
  function updateStatus(ids: string[], status: ChangeStatus) {
    if (!analysis) return;
    const edits = analysis.edits.map(edit => ids.includes(edit.id) ? { ...edit, status } : edit);
    const problems = validateSelection(files, edits);
    if (problems.length) { setError(problems.join(" ")); return; }
    setError("");
    setExported(false);
    setHistory(old => [...old, { analysis, decisions: keptDecisions }]);
    setAnalysis({ ...analysis, edits });
  }
  function keepDecision(id: string) {
    if (!analysis) return;
    setExported(false);
    setHistory(old => [...old, { analysis, decisions: keptDecisions }]);
    setKeptDecisions(old => old.includes(id) ? old.filter(item => item !== id) : [...old, id]);
  }
  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setAnalysis(previous.analysis); setKeptDecisions(previous.decisions); setHistory(old => old.slice(0, -1)); setNotice("Last review action undone.");
    setExported(false);
  }

  function downloadBundle() {
    if (!analysis) return;
    try {
      const bundle = exportBundle(files, analysis, keptDecisions);
      const blob = new Blob([bundle.bytes], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = "ripple-updated-bundle.zip"; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExported(true); setNotice(`Bundle downloaded: ${files.length} files and a review report. Originals remain unchanged.`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "The bundle could not be exported."); }
  }

  return <div className="app-shell">
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <aside className="sidebar">
      <a href="/" className="brand" aria-label="Ripple home"><span className="brand-mark"><i /><i /><i /></span><span>ripple<span className="brand-period">.</span></span></a>
      <div className="workspace-label">YOUR WORKSPACE</div>
      <nav aria-label="Main navigation">
        <a className="nav-item active" href="#workspace"><Layers3 size={19} /> Change workspace <span className="nav-dot" /></a>
        <button className="nav-item" onClick={() => setHelp(true)}><CircleHelp size={19} /> How it works</button>
        <a className="nav-item" href={SESSION_URL} target="_blank" rel="noreferrer"><GitBranch size={19} /> Build session</a>
      </nav>
      <div className="sidebar-bottom"><div className="side-art"><span /><span /><span /></div><h3>A small change.<br />A better way forward.</h3><p>Catch the details.<br />Keep the bigger picture.</p><div className="side-footer"><span className="side-monogram">R</span><span>Made for your next change<small>RIPPLE · V1.0</small></span></div></div>
    </aside>
    <div className="main-shell">
      <header className="topbar"><div className="breadcrumb"><FolderOpen size={17} /><span>Workspace</span><span className="slash">/</span><strong>{sampleBundle ? "Community workshop" : "Your document bundle"}</strong></div><div className="top-actions"><button className="text-button sample-reset" onClick={loadSample} disabled={busy}><RotateCcw size={15} /> Load sample</button><button className="connection-button" onClick={() => setSettings(true)}><span className={serverReady || apiKey ? "connection-dot connected" : "connection-dot"} />{serverReady || apiKey ? "AI connected" : "Connect OpenAI"}<Settings2 size={15} /></button></div></header>
      <main id="workspace" className="workspace">
        <div className="hero"><div><div className="eyebrow"><Activity size={14} /> CHANGE, WITHOUT THE CHASE</div><h1>One change.<br /><span>Everything in sync.</span></h1><p>The date moved. The plan changed. Catch every ripple.</p></div><div className="hero-note"><span className="note-orbit"><ScanLine size={21} /></span><div>See the impact.<br /><strong>You make the call.</strong></div></div></div>
        <div className="workspace-grid">
          <aside className="bundle-panel" aria-label="Document bundle">
            <div className="panel-heading"><h2>Your bundle <span className="count">{files.length}</span></h2><button className="icon-button" title="Add files" aria-label="Add files" onClick={() => fileInput.current?.click()} disabled={busy}><Plus size={19} /></button></div>
            <div className="bundle-subtitle">{sampleBundle ? "A workshop, in three places." : "The files that need to agree."}</div>
            {files.length > 0 && <button className={`file-row all-files ${activeFile === "all" ? "selected" : ""}`} onClick={() => setActiveFile("all")}><Layers3 size={18} /><span>All files</span>{analysis && <span className="file-count">{analysis.edits.length}</span>}</button>}
            <div className="file-list">{files.map(file => <div key={file.id} className={`file-item ${activeFile === file.id ? "selected" : ""}`}><button className="file-row" onClick={() => setActiveFile(file.id)}><span className={`file-icon ${file.name.endsWith(".ics") ? "calendar" : file.name.endsWith(".md") ? "markdown" : "text"}`}><FileIcon name={file.name} /></span><span className="file-info"><strong>{file.name}</strong><small>{file.name.split(".").at(-1)?.toUpperCase()} · {(new TextEncoder().encode(file.content).length / 1024).toFixed(1)} KB</small></span>{analysis && <span className="file-count">{analysis.edits.filter(e => e.fileId === file.id).length}</span>}</button><div className="file-tools"><button onClick={() => setPreview(file.id)}>View file</button><button aria-label={`Remove ${file.name}`} disabled={busy} onClick={() => { setFiles(old => old.filter(f => f.id !== file.id)); resetReview(); setActiveFile("all"); setMode("openai"); }}><X size={13} /></button></div></div>)}</div>
            <button className={`upload-zone ${dragging ? "dragging" : ""}`} disabled={busy} onClick={() => fileInput.current?.click()} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); if (!busy) void importFiles(e.dataTransfer.files); }}><Upload size={22} /><strong>Drop in your files</strong><span>or click to browse</span><small>TXT, Markdown, ICS · up to 12 files</small></button>
            <input ref={fileInput} type="file" className="visually-hidden" accept=".txt,.md,.ics" multiple onChange={e => { if (e.target.files?.length) void importFiles(e.target.files); }} aria-label="Upload text, Markdown, or calendar files" />
            <div className="privacy-note"><LockKeyhole size={15} /><p>Originals stay untouched.<br />You choose what changes.</p></div>
          </aside>
          <div className="work-column">
            <section className="composer" aria-labelledby="change-heading"><div className="composer-heading"><h2 id="change-heading"><span className="sparkle-badge"><Sparkles size={18} /></span>What changed?</h2><div className="mode-switch" aria-label="Analysis mode"><button className={mode === "sample" ? "chosen" : ""} onClick={() => setMode("sample")} disabled={busy || !sampleBundle}>Sample</button><button className={mode === "openai" ? "chosen" : ""} onClick={() => setMode("openai")} disabled={busy}>Live AI</button></div></div><textarea ref={requestInput} value={request} maxLength={4000} onChange={e => { setRequest(e.target.value); resetReview(); }} disabled={busy} onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !busy) { e.preventDefault(); void analyze(); } }} placeholder="The launch moved to 15 December. Update the plan, invite, and calendar, but keep the venue…" aria-label="Describe the change" /><div className="composer-footer"><span>{mode === "sample" ? <><Sparkles size={14} /> Curated demo · no API call</> : <><ShieldCheck size={14} /> Files sent to OpenAI for analysis</>}</span><button className="primary-button" onClick={() => void analyze()} disabled={busy || !files.length || !request.trim()}>{busy ? <LoaderCircle size={17} className="spin" /> : <ScanLine size={17} />}{busy ? "Tracing the changes…" : mode === "sample" ? "See the ripple effect" : "Find affected details"}</button></div></section>
            {error && <div className="message error" role="alert"><AlertCircle size={18} /><span>{error}</span><button className="icon-button" aria-label="Dismiss error" onClick={() => setError("")}><X size={16} /></button></div>}
            {notice && <div className="toast" role="status" aria-live="polite"><Check size={16} /><span>{notice}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={15} /></button></div>}
            {busy && <div className="loading-panel" role="status"><span className="loading-orbit"><ScanLine size={28} /></span><h3>Following every thread</h3><p>Reading your bundle, checking dependencies,<br />and validating proposed edits against the originals.</p></div>}
            {!analysis && !busy && <section className="empty-review"><div className="impact-map" aria-hidden="true"><div className="map-orbit orbit-one" /><div className="map-orbit orbit-two" /><div className="map-center"><span className="brand-mark"><i /><i /><i /></span></div><span className="map-file file-one"><FileText size={19} /> Agenda</span><span className="map-file file-two"><CalendarDays size={19} /> Calendar</span><span className="map-file file-three"><FileText size={19} /> Invitation</span><span className="map-spark"><Sparkles size={13} /></span></div><h2>Everything is connected.</h2><p>Ripple finds the details that depend on your change.<br />Review exact edits before anything moves.</p><div className="empty-benefits"><span><Check size={15} /> Exact before & after</span><span><Check size={15} /> You approve every edit</span></div></section>}
            {analysis && !busy && <section ref={reviewRef} className="review" aria-labelledby="review-heading"><div className="review-heading"><div><div className="eyebrow">THE RIPPLE EFFECT</div><h2 id="review-heading">Here’s what changes.</h2></div><span className="source-badge">{analysis.source === "sample" ? "Sample analysis" : "OpenAI analysis"}</span></div><p className="analysis-summary">{analysis.summary}</p><div className="stats-row"><div><strong>{affected}</strong><span>affected files</span></div><div><strong>{analysis.edits.length}</strong><span>validated edits</span></div><div className={unresolved ? "attention-stat" : ""}><strong>{unresolved}</strong><span>open decisions</span></div><div><strong>{accepted}</strong><span>accepted</span></div></div>
              {analysis.warnings.map((warning, i) => <div key={i} className="message warning"><AlertCircle size={17} /><span>{warning}</span></div>)}
              {analysis.decisions.filter(d => activeFile === "all" || activeFile === d.fileId).map(decision => <article className={`decision-card ${keptDecisions.includes(decision.id) ? "resolved" : ""}`} key={decision.id}><div className="decision-title"><CircleHelp size={20} /><span>{keptDecisions.includes(decision.id) ? "DECISION RECORDED" : "A HUMAN CALL"}</span></div><h3>{decision.question}</h3><p>{decision.context}</p><div className="decision-actions"><button className="secondary-button" onClick={() => keepDecision(decision.id)}>{keptDecisions.includes(decision.id) ? <><Check size={15} /> Keeping the original</> : "Keep original"}</button><button className="text-button" onClick={() => { requestInput.current?.focus(); setNotice("Add the new deadline to your request, then analyze again with Live AI."); }}>Clarify in your request</button></div></article>)}
              <div className="review-toolbar"><span>{activeFile === "all" ? "All proposed edits" : files.find(f => f.id === activeFile)?.name}<small>{visibleEdits.length}</small></span><div><button className="text-button" disabled={!history.length} onClick={undo}><RotateCcw size={14} /> Undo</button><button className="text-button accept-all" disabled={!pending} onClick={() => updateStatus(analysis.edits.filter(e => e.status === "pending").map(e => e.id), "accepted")}><CheckCheck size={16} /> Accept all pending</button></div></div>
              {visibleEdits.length === 0 && <div className="no-changes"><ShieldCheck size={24} /><h3>No edits proposed here</h3><p>This file stays exactly as it is.</p></div>}
              <div className="change-list">{visibleEdits.map(edit => <article key={edit.id} className={`change-card ${edit.status}`}><div className="change-heading"><div><span className="change-file"><FileIcon name={files.find(f => f.id === edit.fileId)?.name || "file.txt"} size={14} />{files.find(f => f.id === edit.fileId)?.name}</span><h3>{edit.title}</h3></div><span className={`change-kind ${edit.kind}`}>{edit.kind === "dependent" ? <GitBranch size={12} /> : <ScanLine size={12} />}{edit.kind === "dependent" ? "Connected detail" : "Direct change"}</span></div><div className="diff-grid"><div className="diff-before"><span className="diff-label">BEFORE</span><pre>{edit.before}</pre></div><div className="diff-after"><span className="diff-label">AFTER</span><pre>{edit.after}</pre></div></div><div className="change-footer"><p>{edit.reason}</p><div className="edit-actions">{edit.status !== "pending" ? <><span className={`status-label ${edit.status}`}>{edit.status === "accepted" ? <Check size={15} /> : <X size={15} />}{edit.status === "accepted" ? "Accepted" : "Skipped"}</span><button className="icon-button" title="Reset this edit" aria-label={`Reset ${edit.title}`} onClick={() => updateStatus([edit.id], "pending")}><RotateCcw size={14} /></button></> : <><button className="reject-button" onClick={() => updateStatus([edit.id], "rejected")} aria-label={`Skip ${edit.title}`}><X size={15} /><span>Skip</span></button><button className="accept-button" onClick={() => updateStatus([edit.id], "accepted")} aria-label={`Accept ${edit.title}`}><Check size={15} />Accept</button></>}</div></div></article>)}</div>
              <div className="review-bottom"><ShieldCheck size={17} /><span>{accepted} accepted · {pending} pending · {unresolved} open decisions. Only accepted edits appear in file previews.</span></div>
              <div className={`export-bar ${exported ? "exported" : ""}`}><div className="export-icon">{exported ? <CheckCheck size={24} /> : <Download size={24} />}</div><div className="export-copy"><h3>{exported ? "Your bundle is ready." : "Make it official."}</h3><p>{pending || unresolved ? "Pending edits and open decisions stay unchanged. A review report is included." : "Your approved files, together with a record of every decision."}</p></div><button className="primary-button" disabled={!accepted} onClick={downloadBundle}><Download size={16} />{exported ? "Download again" : "Export accepted changes"}</button></div>
            </section>}
          </div>
        </div>
        <footer className="page-footer"><span>One source of change. A bundle that agrees.</span><span>Built at the OpenAI community event · Hyderabad</span></footer>
      </main>
    </div>
    {settings && <Modal title="Connect your AI" onClose={() => setSettings(false)}><p className="modal-copy">{serverReady ? "The workspace has a server-side OpenAI key configured. You're ready to use Live AI." : "Use your OpenAI API key to analyze your own files and change requests."}</p><label className="input-label" htmlFor="api-key">Optional key for this browser session</label><input id="api-key" type="password" className="key-input" autoComplete="off" spellCheck={false} value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="sk-…" /><p className="input-hint">Kept in memory only. It is sent to this app’s server for OpenAI requests and cleared when you reload. Files are sent to OpenAI only when you run Live AI.</p><div className="modal-actions"><button className="text-button" onClick={() => setApiKey("")}>Clear key</button><button className="primary-button" onClick={() => { setSettings(false); setMode("openai"); }}>Use Live AI</button></div></Modal>}
    {help && <Modal title="A change is rarely just one change." onClose={() => setHelp(false)}><div className="help-step"><Upload /><div><h3>Bring the whole bundle</h3><p>Upload text, Markdown, and calendar files that describe the same plan.</p></div></div><div className="help-step"><ScanLine /><div><h3>Say what changed</h3><p>Give a specific date, time, venue, or detail. Ripple looks for direct changes and connected details.</p></div></div><div className="help-step"><CheckCheck /><div><h3>Make the final call</h3><p>Review every before-and-after. Keep or skip each edit. Ambiguous decisions stay with you.</p></div></div><div className="help-note">The sample mode uses a prepared example. Live AI analyzes your actual files. AI proposals can miss details, so review the whole bundle before sharing.</div></Modal>}
    {previewFile && <Modal title={previewFile.name} onClose={() => setPreview(null)}><p className="modal-copy">{analysis && accepted ? "Preview includes accepted edits only." : "Your original file. Nothing has changed."}</p><pre className="document-preview">{analysis ? applyEdits(previewFile, analysis.edits) : previewFile.content}</pre></Modal>}
  </div>;
}
