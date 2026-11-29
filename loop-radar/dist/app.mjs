import { parseImport, analyze, mergeSessions, formatDuration, exportReport, MAX_BYTES } from './engine.mjs';
import { DEMO } from './demo.mjs';

const $ = id => document.getElementById(id);
const h = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let sessions = [], warnings = [], active = '', tab = 'evidence', demo = true, result;
const clock = timestamp => { const date = new Date(timestamp); return Number.isNaN(+date) ? 'Time unavailable' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };

function setData(parsed, isDemo) {
  sessions = mergeSessions(parsed.sessions); warnings = parsed.warnings; demo = isDemo; active = ''; tab = 'evidence';
  $('session-filter').innerHTML = '<option value="all">All sessions</option>' + sessions.map(s => `<option value="${h(s.id)}">${h(s.title)}</option>`).join('');
  $('search').value = '';
  $('dataset-badge').textContent = demo ? 'SAMPLE DATA' : 'YOUR IMPORT';
  $('dataset-badge').classList.toggle('imported', !demo);
  $('dataset-name').textContent = demo ? 'Storefront development' : `${sessions.length} imported session${sessions.length === 1 ? '' : 's'}`;
  $('dataset-meta').textContent = `${sessions.length} sessions · ${[...new Set(sessions.map(s => s.agent))].join(' + ')}`;
  $('load-demo').textContent = demo ? 'Reset demo' : 'Load demo';
  render();
}

function render() {
  const scope = $('session-filter').value;
  result = analyze(scope === 'all' ? sessions : sessions.filter(s => s.id === scope));
  const query = $('search').value.toLowerCase().trim();
  const visible = result.patterns.filter(p => `${p.command} ${p.signature}`.toLowerCase().includes(query));
  if (!visible.some(p => p.id === active)) active = visible[0]?.id ?? '';
  $('pattern-count').textContent = result.patterns.length;
  $('repeat-count').textContent = result.repeats;
  $('runtime-count').textContent = result.measured ? formatDuration(result.durationMs) : '—';
  $('calls-note').textContent = `across ${result.calls} shell results`;
  $('runtime-note').textContent = `${result.measured} of ${result.repeats} repeats measured`;
  $('patterns-label').textContent = String(result.patterns.length).padStart(2, '0');
  $('patterns').innerHTML = visible.length ? visible.map((p, i) => `<button class="pattern ${p.id === active ? 'active' : ''}" data-pattern="${i}" aria-pressed="${p.id === active}"><div class="pattern-main"><span class="pattern-icon ${p.laterPass ? 'pass-icon' : ''}" aria-hidden="true">${p.laterPass ? '✓' : '↻'}</span><div><code>${h(p.command)}</code><p>${h(p.signature)}</p><div class="pattern-meta"><span class="badge ${p.laterPass ? 'passed' : 'open'}">${p.laterPass ? 'Later pass' : 'No later pass'}</span><span>${p.sessions} session${p.sessions === 1 ? '' : 's'}</span></div></div></div><div class="failure-count"><strong>${p.failures.length}<span>×</span></strong><small>${p.measured ? formatDuration(p.durationMs) : 'No timing'}</small></div></button>`).join('') : `<div class="empty"><span aria-hidden="true">◎</span><h3>${query ? 'No matching commands' : 'No repeated failures found'}</h3><p>${query ? 'Try another command or error message.' : result.calls ? 'No supported command failed twice with the same error in this scope.' : 'This import contains no supported shell results. Check the coverage notes or try another export.'}</p></div>`;
  $('patterns').querySelectorAll('[data-pattern]').forEach(button => button.addEventListener('click', () => { active = visible[Number(button.dataset.pattern)].id; tab = 'evidence'; render(); }));
  renderDetail(result.patterns.find(p => p.id === active));
  $('coverage-summary').textContent = `Import coverage & measurement notes${warnings.length ? ` · ${warnings.length} notes` : ''}`;
  $('coverage-content').innerHTML = `<p>${result.calls} shell results analyzed; ${result.unknown} have no explicit exit status. Repeated-failure counts exclude unknown results.</p><p>Runtime adds measured execution time after the first occurrence of each pattern. It excludes thinking time and gaps between calls. ${demo ? 'All demo sessions are synthetic examples.' : 'Imported data stays in this tab and is cleared on reload.'}</p>${warnings.length ? `<ul>${warnings.map(w => `<li>${h(w)}</li>`).join('')}</ul>` : ''}`;
  $('export-button').disabled = !result.calls;
}

function renderDetail(p) {
  if (!p) { $('detail').innerHTML = '<div class="empty detail-empty"><span aria-hidden="true">⌁</span><h3>The evidence lives here.</h3><p>Select a repeat pattern to inspect its attempts.</p></div>'; return; }
  $('detail').innerHTML = `<div class="detail-heading"><div><span class="eyebrow">PATTERN INSPECTOR</span><h3>${p.failures.length} failures. ${p.laterPass ? 'A later pass.' : 'Worth checking.'}</h3></div><span class="badge ${p.laterPass ? 'passed' : 'open'}">${p.laterPass ? 'Later pass recorded' : 'No later pass recorded'}</span></div><div class="detail-command"><span>$</span><code>${h(p.command)}</code><button class="copy-button" id="copy-command" aria-label="Copy command">Copy</button></div><div class="detail-tabs" role="tablist" aria-label="Pattern detail"><button role="tab" aria-selected="${tab === 'evidence'}" id="evidence-tab" aria-controls="detail-content" class="${tab === 'evidence' ? 'current' : ''}">Attempt history <span>${p.attempts.length}</span></button><button role="tab" aria-selected="${tab === 'next'}" id="next-tab" aria-controls="detail-content" class="${tab === 'next' ? 'current' : ''}">Next check</button></div><div id="detail-content" role="tabpanel" aria-labelledby="${tab === 'evidence' ? 'evidence-tab' : 'next-tab'}">${tab === 'evidence' ? `<div class="timeline">${p.attempts.map((e, i) => `<details class="attempt ${e.status}" ${i === 0 ? 'open' : ''}><summary><span class="attempt-dot" aria-hidden="true">${e.status === 'passed' ? '✓' : '×'}</span><span class="attempt-summary"><strong>${e.status === 'passed' ? 'Passed' : i === 0 ? 'First failure' : 'Failed again'} <small>${h(clock(e.timestamp))}</small></strong><span>${h(e.sessionTitle)} · record ${e.line}</span></span><span class="attempt-duration">${e.durationMs === null ? '—' : formatDuration(e.durationMs)}</span></summary><div class="attempt-body"><pre>${h(e.output.slice(0, 8000) || '(No output recorded)')}${e.output.length > 8000 ? '\n[Preview truncated at 8,000 characters]' : ''}</pre><div class="source-line">Exit ${e.exitCode ?? 'unknown'} · ${h(e.source)}${e.url ? ` · <a href="${h(e.url)}" target="_blank" rel="noreferrer">Open Entire session</a>` : ''}</div></div></details>`).join('')}</div>` : `<div class="next-check"><span class="check-icon" aria-hidden="true">⌘</span><h4>A better next step</h4><p>${h(p.advice)}</p><div class="context-block"><span>WORKING DIRECTORY</span><code>${h(p.cwd || 'Not recorded')}</code></div><div class="context-block"><span>MATCHED ERROR SIGNATURE</span><code>${h(p.signature)}</code></div><p class="caution">${p.laterPass ? 'A later success is recorded for this command. Inspect the intervening edits before treating it as a reusable fix.' : 'No later success appears in the imported evidence. The session may continue beyond this export.'}</p><button class="button secondary" id="copy-next">Copy review note</button></div>`}</div>`;
  $('evidence-tab').onclick = () => { tab = 'evidence'; renderDetail(p); $('evidence-tab').focus(); };
  $('next-tab').onclick = () => { tab = 'next'; renderDetail(p); $('next-tab').focus(); };
  for (const id of ['evidence-tab', 'next-tab']) $(id).onkeydown = e => { if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); tab = tab === 'evidence' ? 'next' : 'evidence'; renderDetail(p); $(tab === 'evidence' ? 'evidence-tab' : 'next-tab').focus(); } };
  $('copy-command').onclick = () => copy(p.command);
  if ($('copy-next')) $('copy-next').onclick = () => copy(`Review repeated failures of: ${p.command}\nObserved: ${p.signature}\nSuggested next check: ${p.advice}\n${p.laterPass ? 'A later pass is recorded.' : 'No later pass is recorded.'}\nReview suggestion only; no command has been executed.`);
}

function notice(message) { $('notice').textContent = message; $('notice').hidden = !message; }
async function copy(text) { try { await navigator.clipboard.writeText(text); notice('Copied to clipboard.'); } catch { notice('Clipboard is unavailable here. Use Export report to save the evidence.'); } }
function download(text, name, type) { const url = URL.createObjectURL(new Blob([text], { type })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function importError(message) { $('import-error').textContent = message; $('import-error').hidden = !message; }
function openImport() { importError(''); $('import-dialog').showModal(); }
async function loadFiles(files) {
  importError('');
  try {
    const list = [...files];
    if (!list.length) return;
    if (list.length > 20 || list.reduce((n, f) => n + f.size, 0) > 30 * 1024 * 1024) throw new Error('Choose up to 20 files, with a combined size under 30 MB.');
    if (list.some(f => f.size > MAX_BYTES)) throw new Error('Each file must be smaller than 10 MB.');
    const parsed = await Promise.all(list.map(async file => parseImport(await file.text(), file.name)));
    const combined = { sessions: parsed.flatMap(p => p.sessions), warnings: parsed.flatMap(p => p.warnings) };
    if (!combined.sessions.some(s => s.events.length)) throw new Error('No supported shell results were found. Import an Entire normalized transcript, Codex rollout, Claude Code JSONL, or the example JSON format. Opaque orchestration calls are not analyzed.');
    setData(combined, false); $('import-dialog').close(); notice(`Imported ${list.length} file${list.length === 1 ? '' : 's'}. Your data stays in this tab.`);
  } catch (error) { importError(error.message || 'Unable to read these files.'); }
  $('file-input').value = '';
}

$('import-button').onclick = openImport; $('sidebar-import').onclick = openImport;
$('method-button').onclick = () => $('method-dialog').showModal();
document.querySelectorAll('.close-dialog').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) { const box = d.getBoundingClientRect(); if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) d.close(); } }));
$('file-input').onchange = e => loadFiles(e.target.files);
for (const type of ['dragenter', 'dragover']) $('drop-zone').addEventListener(type, e => { e.preventDefault(); $('drop-zone').classList.add('dragging'); });
for (const type of ['dragleave', 'drop']) $('drop-zone').addEventListener(type, e => { e.preventDefault(); $('drop-zone').classList.remove('dragging'); if (type === 'drop') loadFiles(e.dataTransfer.files); });
$('analyze-paste').onclick = () => {
  importError('');
  try {
    const parsed = parseImport($('paste-input').value, 'Pasted export');
    if (!parsed.sessions.some(s => s.events.length)) throw new Error('No supported shell results found. Try the example JSON format.');
    setData(parsed, false); $('import-dialog').close(); $('paste-input').value = ''; notice('Export analyzed. Data stays in this tab.');
  } catch (e) { importError(e.message); }
};
$('load-demo').onclick = () => { setData(parseImport(JSON.stringify(DEMO)), true); notice('Synthetic example loaded. Import your sessions for real results.'); };
$('download-demo').onclick = () => download(JSON.stringify(DEMO, null, 2), 'loop-radar-example.json', 'application/json');
$('export-button').onclick = () => { download(exportReport(result, demo ? 'Synthetic storefront demo' : 'User-imported sessions'), 'loop-radar-report.md', 'text/markdown'); notice('Report exported for the selected session scope. Command search does not restrict the report.'); };
$('session-filter').onchange = () => { active = ''; render(); };
$('search').oninput = render;
setData(parseImport(JSON.stringify(DEMO)), true);
