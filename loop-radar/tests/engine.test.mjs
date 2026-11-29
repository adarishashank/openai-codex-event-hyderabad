import test from 'node:test';
import assert from 'node:assert/strict';
import { parseImport, analyze, mergeSessions, safeEntireUrl, exportReport } from '../dist/engine.mjs';

const event = (id, exitCode = 1, extra = {}) => ({ id, command: 'npm test', cwd: '/project', exitCode, output: 'Error: missing dependency', timestamp: `2026-11-29T10:0${id}:00Z`, ...extra });
const bundle = events => JSON.stringify({ format: 'loop-radar/v1', repo: 'demo', sessions: [{ id: 's1', events }] });
const run = events => analyze(parseImport(bundle(events)).sessions);

test('groups repeated failures and finds an explicit later pass', () => {
  const r = run([event(1, 1, { durationMs: 9000 }), event(2, 1, { durationMs: 2000 }), event(3, 0)]);
  assert.equal(r.patterns.length, 1); assert.equal(r.repeats, 1); assert.equal(r.durationMs, 2000);
  assert.equal(r.patterns[0].laterPass.exitCode, 0);
});
test('successful output containing error is never counted as a failure', () => assert.equal(run([event(1, 0), event(2, 0)]).failures, 0));
test('unknown status and missing duration are not fabricated', () => {
  const r = run([event(1, undefined), event(2, undefined)]);
  // event's default argument is 1, so construct truly absent values explicitly.
  const actual = run([{ command: 'npm test', output: 'Error: scary log' }]);
  assert.equal(actual.unknown, 1); assert.equal(actual.failures, 0); assert.equal(r.measured, 0);
});
test('different errors, directories and quoted arguments stay separate', () => {
  const r = run([event(1), event(2, 1, { output: 'Error: wrong schema' }), event(3, 1, { cwd: '/other' }), event(4, 1, { command: 'npm test -- "a  b"' }), event(5, 1, { command: 'npm test -- "a b"' })]);
  assert.equal(r.patterns.length, 0);
});
test('a pass before the last failure does not mark a later pass', () => assert.equal(run([event(1), event(2, 0), event(3)]).patterns[0].laterPass, null));
test('joins Codex results by call id even when interleaved', () => {
  const records = [
    { type: 'session_meta', payload: { id: 'codex', cwd: '/p' } },
    { type: 'response_item', payload: { type: 'function_call', name: 'exec_command', call_id: 'a', arguments: '{"cmd":"npm test"}' } },
    { type: 'response_item', payload: { type: 'function_call', name: 'exec_command', call_id: 'b', arguments: '{"cmd":"npm run build"}' } },
    { type: 'response_item', payload: { type: 'function_call_output', call_id: 'b', output: 'Process exited with code 0\nOutput: Error examples tested' } },
    { type: 'response_item', payload: { type: 'function_call_output', call_id: 'a', output: 'Process exited with code 1\nWall time: 2 seconds\nError: failed' } },
  ];
  const { sessions } = parseImport(records.map(x => JSON.stringify(x)).join('\n'));
  assert.equal(sessions[0].events[0].command, 'npm run build');
  assert.equal(sessions[0].events[0].status, 'passed');
  assert.equal(sessions[0].events[1].durationMs, 2000);
});
test('reads Entire normalized tool results and Claude result blocks', () => {
  const records = [
    { content: [{ type: 'tool_use', id: 'a', name: 'exec_command', input: { cmd: 'npm test' }, result: { exit_code: 1, output: 'Error: missing dependency' } }] },
    { sessionId: 'claude', message: { content: [{ type: 'tool_use', id: 'b', name: 'Bash', input: { command: 'npm test' } }] } },
    { message: { content: [{ type: 'tool_result', tool_use_id: 'b', is_error: true, content: 'Error: missing dependency' }] } },
  ];
  const r = analyze(parseImport(JSON.stringify(records)).sessions);
  assert.equal(r.failures, 2); assert.equal(r.patterns.length, 1);
});
test('overlapping checkpoints deduplicate stable session and call IDs', () => {
  const a = parseImport(bundle([event(1), event(2)])).sessions;
  assert.equal(analyze(mergeSessions([...a, ...a])).calls, 2);
});
test('rejects malformed or empty imports and unsafe source links', () => {
  assert.throws(() => parseImport('not json'), /invalid JSON/);
  assert.throws(() => parseImport(''), /empty/);
  assert.equal(safeEntireUrl('javascript:alert(1)'), '');
  assert.equal(safeEntireUrl('https://entire.com.evil.test/a'), '');
  assert.equal(safeEntireUrl('https://entire.com/gh/demo/session/a'), 'https://entire.com/gh/demo/session/a');
});
test('report includes evidence and measurement limits', () => {
  const report = exportReport(run([event(1), event(2)]));
  assert.match(report, /record 2/); assert.match(report, /0\/1 measured/); assert.match(report, /not proof of wasted effort/);
});
test('Entire result cwd and source record survive portable export', () => {
  const parsed = parseImport(JSON.stringify([{ content: [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'npm test' }, result: { exitCode: 1, cwd: '/actual', output: 'Error: missing' } }] }]));
  assert.equal(parsed.sessions[0].events[0].cwd, '/actual');
  const portable = parseImport(bundle([event(1, 1, { sourceRecord: 73 })]));
  assert.equal(portable.sessions[0].events[0].line, 73);
});
test('specific error takes precedence over a shared FAIL test filename', () => {
  const r = run([event(1, 1, { output: 'FAIL test.ts\nError: A' }), event(2, 1, { output: 'FAIL test.ts\nError: B' })]);
  assert.equal(r.patterns.length, 0);
});
test('explicit success beats error-like structured stdout', () => {
  const r = run([event(1, 0, { output: '{"is_error":true,"exit_code":1}' })]);
  assert.equal(r.failures, 0);
});
test('unidentified exports with the same filename are not silently merged', () => {
  const a = parseImport(JSON.stringify([event(1)]), 'transcript.jsonl');
  const b = parseImport(JSON.stringify([event(1)]), 'transcript.jsonl');
  assert.equal(mergeSessions([...a.sessions, ...b.sessions]).length, 2);
});
