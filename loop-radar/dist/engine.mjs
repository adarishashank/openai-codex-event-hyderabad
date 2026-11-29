export const MAX_BYTES = 10 * 1024 * 1024;
const MAX_RECORDS = 50_000;
let importSequence = 0;
const ansi = /\x1b\[[0-?]*[ -/]*[@-~]/g;
const clean = value => String(value ?? '').replace(ansi, '').replace(/\r/g, '');
const json = value => { if (typeof value !== 'string') return value; try { return JSON.parse(value); } catch { return value; } };

export function outputText(value) {
  if (value == null) return '';
  if (typeof value === 'string') return clean(value);
  if (Array.isArray(value)) return value.map(outputText).filter(Boolean).join('\n');
  if (typeof value === 'object') {
    if (value.text != null) return outputText(value.text);
    if (value.output != null) return outputText(value.output);
    if (value.content != null) return outputText(value.content);
    if (value.error != null) return outputText(value.error);
    return clean(JSON.stringify(value));
  }
  return String(value);
}

function resultInfo(value, explicit = {}) {
  const decoded = json(value);
  const text = outputText(decoded);
  let code = Number.isInteger(explicit.exitCode) ? explicit.exitCode : null;
  let duration = Number.isFinite(explicit.durationMs) && explicit.durationMs >= 0 ? explicit.durationMs : null;
  let isError = explicit.isError === true;
  function visit(v, depth = 0) {
    if (depth > 6 || !v || typeof v !== 'object') return;
    if (Number.isInteger(v.exit_code)) code ??= v.exit_code;
    if (Number.isInteger(v.exitCode)) code ??= v.exitCode;
    if (Number.isFinite(v.wall_time_seconds) && v.wall_time_seconds >= 0) duration ??= v.wall_time_seconds * 1000;
    if (v.is_error === true || v.isError === true) isError = true;
    if (Array.isArray(v)) v.forEach(x => visit(x, depth + 1));
    else for (const key of ['output', 'content', 'result', 'value']) {
      const nested = json(v[key]);
      if (typeof nested === 'object') visit(nested, depth + 1);
    }
  }
  visit(decoded);
  const codeMatch = text.match(/(?:^|\n)\s*(?:Process exited with code|exit(?:ed)?(?:_| )code[:=]?)\s*(-?\d+)\b/i);
  if (codeMatch) code ??= Number(codeMatch[1]);
  const timeMatch = text.match(/Wall time(?: seconds)?:?\s*([\d.]+)\s*(?:s\b|seconds\b)/i);
  if (timeMatch) duration ??= Number(timeMatch[1]) * 1000;
  return { output: text, exitCode: code, durationMs: duration, status: code === 0 ? 'passed' : code !== null || isError ? 'failed' : 'unknown' };
}

function commandInfo(input, tool) {
  const v = json(input);
  if (v && typeof v === 'object') {
    const command = v.cmd ?? v.command;
    if (typeof command === 'string') return { command: command.trim(), cwd: v.workdir ?? v.cwd ?? '' };
    if (Array.isArray(command) && command.every(x => typeof x === 'string')) return { command: command.join(' '), cwd: v.workdir ?? v.cwd ?? '' };
  }
  if (typeof v === 'string' && /^(?:bash|shell|exec_command|terminal)$/i.test(tool)) return { command: v.trim(), cwd: '' };
  return null;
}

function fingerprint(event) {
  const lines = event.output.split('\n').map(s => s.trim()).filter(Boolean);
  const line = lines.find(s => /(?:\berror\b|\bERR!\b|\bfatal\b|\bENOENT\b|\bEACCES\b|\bEPERM\b|\bEADDRINUSE\b|\bENOTFOUND\b|not found|permission denied|cannot find|timed out)/i.test(s) && !/^(?:exit code|process exited|chunk id|wall time|output:)/i.test(s)) || lines.find(s => /\bFAIL\b/.test(s));
  return (line || `Exit code ${event.exitCode ?? 'unknown'} (no error line recorded)`).slice(0, 400);
}

export function parseImport(text, filename = 'session.jsonl') {
  if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error(`${filename}: choose a file smaller than 10 MB.`);
  if (!text.trim()) throw new Error(`${filename}: this file is empty.`);
  let document;
  try { document = JSON.parse(text); } catch { /* JSONL below */ }
  const warnings = [];
  let records;
  if (document?.format === 'loop-radar/v1' && Array.isArray(document.sessions)) {
    if (document.sessions.length > 100) throw new Error('Import at most 100 sessions at a time.');
    const parsed = document.sessions.map((session, i) => {
      if (!session || typeof session !== 'object') throw new Error(`Session ${i + 1} is not an object.`);
      return parseSession(session.events ?? [], { id: String(session.id ?? `${filename}:${i}`), title: String(session.title ?? session.id ?? filename), agent: String(session.agent ?? 'Unknown'), repo: String(session.repo ?? document.repo ?? ''), cwd: String(session.cwd ?? ''), source: String(session.source ?? filename), url: safeEntireUrl(session.url), trustedIds: true });
    });
    return { sessions: parsed.map(x => x.session), warnings: parsed.flatMap(x => x.warnings) };
  }
  if (Array.isArray(document)) records = document;
  else if (document && typeof document === 'object') records = Array.isArray(document.events) ? document.events : [document];
  else {
    records = text.split('\n').filter(s => s.trim()).map((line, index) => {
      try { return JSON.parse(line); } catch { throw new Error(`${filename}: invalid JSON near record ${index + 1}. Export JSON or JSONL, not the rendered conversation.`); }
    });
  }
  const meta = records.find(x => x?.type === 'session_meta')?.payload;
  const claude = records.find(x => x?.sessionId)?.sessionId;
  const id = String(meta?.id || claude || `${filename}:import-${++importSequence}`);
  const parsed = parseSession(records, { id, title: filename, agent: meta ? 'Codex' : claude ? 'Claude Code' : 'Entire', repo: '', cwd: String(meta?.cwd ?? ''), source: filename, url: '', trustedIds: Boolean(meta?.id || claude) });
  warnings.push(...parsed.warnings);
  if (!meta?.id && !claude) warnings.push(`${filename}: no session identity was included. Use the Git exporter when combining overlapping checkpoints.`);
  return { sessions: [parsed.session], warnings };
}

export function safeEntireUrl(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && ['entire.com', 'entire.io'].includes(u.hostname) && !u.username && !u.password ? u.href : ''; } catch { return ''; }
}

function parseSession(records, meta) {
  if (!Array.isArray(records) || records.length > MAX_RECORDS) throw new Error('Use a session containing at most 50,000 records.');
  const events = [];
  const pending = new Map();
  let ignoredTools = 0;
  let candidateTools = 0;
  const add = (call, output, row, time, flags = {}) => {
    candidateTools++;
    const info = commandInfo(call.input, call.name);
    if (!info?.command) { ignoredTools++; return; }
    const result = json(output);
    const resultCwd = result && typeof result === 'object' && !Array.isArray(result) ? result.cwd : '';
    events.push({ id: String(call.id ?? `${meta.id}:${row}`), sessionId: meta.id, line: row, tool: String(call.name ?? 'shell'), command: info.command, cwd: String(info.cwd || resultCwd || meta.cwd || ''), timestamp: String(time ?? ''), ...resultInfo(output, flags) });
  };
  records.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    const row = index + 1;
    const timestamp = raw.timestamp ?? raw.ts;
    // Our documented portable event format.
    if (typeof raw.command === 'string') {
      add({ id: raw.id, name: raw.tool ?? 'shell', input: { cmd: raw.command, cwd: raw.cwd } }, raw.output, Number.isSafeInteger(raw.sourceRecord) && raw.sourceRecord > 0 ? raw.sourceRecord : row, timestamp, { exitCode: raw.exitCode, durationMs: raw.durationMs, isError: raw.isError });
      return;
    }
    // Raw Codex rollout: join result to its call by call_id, never by adjacency.
    const p = raw.type === 'response_item' ? raw.payload : raw;
    if (p?.type === 'function_call' || p?.type === 'custom_tool_call') {
      pending.set(p.call_id ?? p.id, { id: p.call_id ?? p.id, name: p.name, input: p.arguments ?? p.input });
    }
    if (p?.type === 'function_call_output' || p?.type === 'custom_tool_call_output') {
      const key = p.call_id ?? p.id;
      const call = pending.get(key);
      if (call) { add(call, p.output, row, timestamp); pending.delete(key); }
    }
    // Entire normalized transcript and Claude Code message.content blocks.
    const blocks = raw.content ?? raw.message?.content;
    if (Array.isArray(blocks)) for (const block of blocks) {
      if (block?.type === 'tool_use') {
        const call = { id: block.id, name: block.name, input: block.input };
        if (Object.hasOwn(block, 'result')) add(call, block.result, row, timestamp);
        else pending.set(block.id, call);
      }
      if (block?.type === 'tool_result') {
        const call = pending.get(block.tool_use_id);
        if (call) { add(call, block.content, row, timestamp, { isError: block.is_error }); pending.delete(block.tool_use_id); }
      }
    }
  });
  const unique = new Map();
  for (const event of events) unique.set(event.id, event);
  const warnings = [];
  if (ignoredTools) warnings.push(`${meta.title}: ${ignoredTools} non-shell or wrapped tool calls skipped; only explicit shell commands are analyzed.`);
  if (pending.size) warnings.push(`${meta.title}: ${pending.size} calls have no matching result.`);
  const unknown = [...unique.values()].filter(x => x.status === 'unknown').length;
  if (unknown) warnings.push(`${meta.title}: ${unknown} command results have no explicit exit status; they are not counted as failures.`);
  if (!unique.size) warnings.push(`${meta.title}: no supported shell results found. Use an Entire transcript, a Codex/Claude export, or the documented JSON format.`);
  return { session: { ...meta, events: [...unique.values()], candidateTools }, warnings };
}

export function mergeSessions(sessions) {
  const map = new Map();
  for (const session of sessions) {
    const previous = map.get(session.id);
    if (!previous) { map.set(session.id, { ...session, events: [...session.events] }); continue; }
    const events = new Map(previous.events.map(x => [x.id, x]));
    for (const event of session.events) events.set(event.id, event);
    previous.events = [...events.values()];
  }
  return [...map.values()];
}

function commandKey(event, session) {
  // Missing cwd cannot establish cross-session identity. Keep that scope separate.
  return JSON.stringify([session.repo, event.cwd || `session:${session.id}`, event.command]);
}

export function analyze(sessions) {
  const merged = mergeSessions(sessions);
  const all = merged.flatMap(session => session.events.map(e => ({ ...e, sessionTitle: session.title, source: session.source, url: session.url, key: commandKey(e, session) })));
  all.sort((a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0) || a.line - b.line);
  const byCommand = new Map();
  for (const event of all) {
    if (!byCommand.has(event.key)) byCommand.set(event.key, []);
    byCommand.get(event.key).push(event);
  }
  const buckets = new Map();
  for (const event of all.filter(x => x.status === 'failed')) {
    const signature = fingerprint(event);
    const id = JSON.stringify([event.key, signature]);
    if (!buckets.has(id)) buckets.set(id, { id, key: event.key, command: event.command, cwd: event.cwd, signature, failures: [] });
    buckets.get(id).failures.push(event);
  }
  const patterns = [...buckets.values()].filter(p => p.failures.length >= 2).map(p => {
    const lastFailure = p.failures.at(-1);
    const failedIds = new Set(p.failures);
    const attempts = byCommand.get(p.key).filter(e => e.status === 'passed' || failedIds.has(e));
    const pass = attempts.find(e => e.status === 'passed' && Date.parse(e.timestamp) > Date.parse(lastFailure.timestamp));
    const repeats = p.failures.slice(1);
    return { ...p, attempts, laterPass: pass ?? null, repeated: repeats.length, measured: repeats.filter(x => x.durationMs !== null).length, durationMs: repeats.reduce((n, e) => n + (e.durationMs ?? 0), 0), sessions: new Set(p.failures.map(x => x.sessionId)).size, advice: adviceFor(p.signature) };
  }).sort((a, b) => b.repeated - a.repeated || b.durationMs - a.durationMs);
  return { patterns, calls: all.length, failures: all.filter(x => x.status === 'failed').length, unknown: all.filter(x => x.status === 'unknown').length, repeats: patterns.reduce((n, p) => n + p.repeated, 0), durationMs: patterns.reduce((n, p) => n + p.durationMs, 0), measured: patterns.reduce((n, p) => n + p.measured, 0), sessions: merged.length };
}

export function adviceFor(error) {
  if (/EACCES|EPERM|permission denied/i.test(error)) return 'Check the execution permissions and sandbox boundary before retrying. A code edit may not address an environment restriction.';
  if (/EADDRINUSE|address already in use/i.test(error)) return 'Identify the process using this port. Reuse the running preview or choose an available port before starting another server.';
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|timed out|network/i.test(error)) return 'Check the host, network access, and service availability. Retry after the environment changes, with a bounded retry count.';
  if (/cannot find|not found|ENOENT|module/i.test(error)) return 'Verify the working directory, dependency installation, and referenced path before repeating the same command.';
  return 'Inspect the first failing assertion or error, make one targeted change, then rerun the narrowest check. Confirm the error changed before repeating the full command.';
}

export function formatDuration(ms) {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
  return `${Math.floor(ms / 60_000)}m ${Math.round(ms % 60_000 / 1000)}s`;
}

export function exportReport(result, label = 'Imported sessions') {
  const lines = ['# Loop Radar — repeated failure report', '', `Dataset: ${label}`, `Generated: ${new Date().toISOString()}`, '', `${result.sessions} sessions · ${result.calls} shell results · ${result.patterns.length} repeated-failure patterns`, `${result.repeats} failures after each pattern’s first occurrence. Recorded repeat runtime: ${formatDuration(result.durationMs)} (${result.measured}/${result.repeats} measured).`, '', 'These are review signals, not proof of wasted effort. Re-running a command after an edit can be valid. Runtime is recorded command execution time, not wall-clock delay, token cost, or estimated savings.', 'A later pass means the same command and scope passed later; it does not prove the underlying issue is permanently fixed.', ''];
  for (const [index, p] of result.patterns.entries()) {
    lines.push(`## ${index + 1}. ${p.failures.length} failures — ${p.laterPass ? 'later pass recorded' : 'no later pass recorded'}`, '', `Command: ${p.command}`, `Directory: ${p.cwd || 'not recorded'}`, `Error: ${p.signature}`, '', `Suggested next check: ${p.advice}`, '', 'Evidence:');
    for (const e of p.attempts) lines.push(`- ${e.sessionTitle}, record ${e.line}, ${e.timestamp || 'time unavailable'}: ${e.status}, exit ${e.exitCode ?? 'unknown'}, runtime ${e.durationMs === null ? 'not recorded' : formatDuration(e.durationMs)}${e.url ? ` — ${e.url}` : ''}`);
    lines.push('');
  }
  return lines.join('\n');
}
