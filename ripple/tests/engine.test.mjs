import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateFiles, validateProposal, applyEdits, validateSelection } from '../lib/engine.ts';
import { parseCalendar, validateCalendarChange } from '../lib/calendar.ts';
import { SAMPLE_FILES, SAMPLE_PROPOSAL, SAMPLE_REQUEST } from '../lib/sample.ts';
import { analyzeWithOpenAI, parseOpenAIResponse } from '../lib/analyzer.ts';

const file = { id: 'doc', name: 'notes.md', content: 'Meet on Friday. Venue: Hall A.' };
const edit = { id: 'date', fileId: 'doc', title: 'Date', before: 'Friday', after: 'Monday', reason: 'Requested', kind: 'direct' };
const proposal = edits => ({ summary: 'Update', edits, decisions: [] });

test('sample applies all seven edits without touching originals or the uncertain deadline', () => {
  assert.deepEqual(validateFiles(SAMPLE_FILES), []);
  const result = validateProposal(SAMPLE_PROPOSAL, SAMPLE_FILES, SAMPLE_REQUEST, 'sample');
  assert.equal(result.edits.length, 7); assert.deepEqual(result.warnings, []);
  const selected = result.edits.map(e => ({ ...e, status: 'accepted' }));
  assert.deepEqual(validateSelection(SAMPLE_FILES, selected), []);
  const agenda = applyEdits(SAMPLE_FILES[0], selected);
  assert.match(agenda, /Monday, 7 December/); assert.match(agenda, /10:15 AM/);
  assert.match(agenda, /Thursday, 3 December at noon/);
  assert.match(SAMPLE_FILES[0].content, /Friday, 4 December/);
  assert.match(applyEdits(SAMPLE_FILES[2], selected), /DTSTART:20261207T043000Z\r\nDTEND:20261207T063000Z/);
});

test('pending and rejected edits do not alter originals', () => {
  const result = validateProposal(proposal([edit]), [file], 'Monday', 'openai');
  assert.equal(applyEdits(file, result.edits), file.content);
  assert.equal(applyEdits(file, result.edits.map(e => ({ ...e, status: 'rejected' }))), file.content);
  assert.equal(applyEdits(file, result.edits.map(e => ({ ...e, status: 'accepted' }))), 'Meet on Monday. Venue: Hall A.');
});

test('an omitted deadline is surfaced as a question without changing it', () => {
  const source = { ...file, content: 'Meet on Friday.\nCatering confirmation is due Thursday.' };
  const result = validateProposal(proposal([edit]), [source], 'Move to Monday', 'openai');
  assert.equal(result.decisions.length, 1);
  assert.equal(result.decisions[0].context, 'Catering confirmation is due Thursday.');
  assert.match(applyEdits(source, result.edits.map(e => ({ ...e, status: 'accepted' }))), /due Thursday/);
});

test('ambiguous and missing source text are excluded', () => {
  const repeated = { ...file, content: 'Friday then Friday' };
  assert.equal(validateProposal(proposal([edit]), [repeated], '', 'openai').edits.length, 0);
  assert.equal(validateProposal(proposal([{ ...edit, before: 'Saturday' }]), [file], '', 'openai').edits.length, 0);
});

test('overlapping edits cannot be silently applied twice', () => {
  const result = validateProposal(proposal([edit, { ...edit, id: 'broad', before: 'on Friday', after: 'on Tuesday' }]), [file], '', 'openai');
  assert.equal(result.edits.length, 1); assert.match(result.warnings[0], /overlap/);
});

test('stale source snapshots cannot be patched', () => {
  const result = validateProposal(proposal([edit]), [file], '', 'openai');
  assert.throws(() => applyEdits({ ...file, content: 'Different source' }, result.edits.map(e => ({ ...e, status: 'accepted' }))), /no longer match/);
});

test('duplicate IDs, empty replacements, and invented files are excluded', () => {
  const result = validateProposal(proposal([edit, { ...edit, before: '' }, { ...edit, fileId: 'missing' }]), [file], '', 'openai');
  assert.equal(result.edits.length, 1); assert.equal(result.warnings.length, 2);
});

test('import rejects path traversal, duplicate names, binary content, and oversized files', () => {
  assert.ok(validateFiles([{ ...file, name: '../notes.md' }]).length);
  assert.ok(validateFiles([file, { ...file, id: 'other' }]).length);
  assert.ok(validateFiles([{ ...file, content: 'binary\0content' }]).length);
  assert.ok(validateFiles([{ ...file, content: 'x'.repeat(80001) }]).length);
});

test('calendar preserves identity and timezone representation', () => {
  const calendar = SAMPLE_FILES[2].content;
  assert.throws(() => validateCalendarChange(calendar, calendar.replace('community-workshop-20261204@ripple.example', 'new-id')), /identifiers/);
  assert.throws(() => validateCalendarChange(calendar, calendar.replace('DTSTART:20261204T103000Z', 'DTSTART;TZID=Asia/Kolkata:20261204T160000')), /timezone/);
});

test('invalid calendar dates, missing wrappers, and end-before-start fail', () => {
  const calendar = SAMPLE_FILES[2].content;
  assert.throws(() => parseCalendar(calendar.replace('20261204T103000Z', '20260230T103000Z')), /Invalid/);
  assert.throws(() => parseCalendar(calendar.replace('END:VCALENDAR', '')), /wrapper/);
  assert.throws(() => parseCalendar(calendar.replace('20261204T123000Z', '20261204T093000Z')), /later/);
});

test('partial calendar selections are rejected even if full proposal is valid', () => {
  const calendar = SAMPLE_FILES[2];
  const result = validateProposal(proposal([
    { ...edit, fileId: calendar.id, id: 'start', before: '20261204T103000Z', after: '20261207T043000Z' },
    { ...edit, fileId: calendar.id, id: 'end', before: '20261204T123000Z', after: '20261207T063000Z' },
  ]), [calendar], '', 'openai');
  assert.equal(result.edits.length, 2);
  assert.ok(validateSelection([calendar], result.edits.map((e,i) => ({ ...e, status: i === 0 ? 'accepted' : 'pending' }))).length);
});

test('recurring event date shifts stay unchanged', () => {
  const calendar = SAMPLE_FILES[2].content.replace('SUMMARY:', 'RRULE:FREQ=WEEKLY\r\nSUMMARY:');
  assert.throws(() => validateCalendarChange(calendar, calendar.replaceAll('20261204T', '20261207T')), /Recurring/);
});

test('model responses handle refusals, incomplete output, and invalid JSON', () => {
  assert.throws(() => parseOpenAIResponse({ status: 'incomplete', output: [] }), /complete/);
  assert.throws(() => parseOpenAIResponse({ status: 'completed', output: [{ content: [{ type: 'refusal' }] }] }), /could not propose/);
  assert.throws(() => parseOpenAIResponse({ status: 'completed', output: [{ content: [{ type: 'output_text', text: 'bad' }] }] }), /invalid proposal/);
  assert.throws(() => parseOpenAIResponse({ status: 'completed', output: [null, { content: [null] }] }), /invalid proposal/);
});

test('duplicate decision IDs cannot create inconsistent review counts', () => {
  const result = validateProposal({ ...proposal([edit]), decisions: [
    { id:'decision',fileId:file.id,question:'Venue?',context:'Hall A' },
    { id:'decision',fileId:file.id,question:'Venue again?',context:'Hall A' },
  ] }, [file], 'Change day', 'openai');
  assert.equal(result.decisions.length, 1);
});

test('live engine requests strict structured output without persisting responses', async () => {
  let sent;
  const fakeFetch = async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses'); sent = JSON.parse(options.body);
    return Response.json({ status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify(proposal([edit])) }] }] });
  };
  const result = await analyzeWithOpenAI({ files: [file], request: 'Move Friday to Monday' }, 'test-key', 'gpt-5.4-mini', fakeFetch);
  assert.equal(result.source, 'openai'); assert.equal(result.edits.length, 1);
  assert.equal(sent.store, false); assert.equal(sent.text.format.strict, true);
});

test('upstream failures do not leak provider response details or keys', async () => {
  await assert.rejects(analyzeWithOpenAI({ files: [file], request: 'Change' }, 'test-secret', undefined, async () => new Response('private provider error test-secret', { status: 401 })), error => !error.message.includes('test-secret') && error.message.includes('not accepted'));
});
