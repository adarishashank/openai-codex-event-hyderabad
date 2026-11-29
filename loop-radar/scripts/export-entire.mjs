#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseImport, mergeSessions } from '../dist/engine.mjs';

const args = process.argv.slice(2);
function flag(name, fallback) { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; }
if (args.includes('--help') || !args.includes('--out')) {
  console.log('Usage: node scripts/export-entire.mjs --repo /path/to/repo --out /tmp/sessions.json [--ref refs/heads/entire/checkpoints/v1]\nReads existing Git-branch checkpoint transcripts. Does not fetch or upload. Ref backends without a checkpoint branch need a downloaded transcript instead. The output file must not already exist.');
  process.exit(args.includes('--help') ? 0 : 1);
}
try {
  const repo = path.resolve(flag('--repo', '.'));
  const out = path.resolve(flag('--out', ''));
  const git = argv => execFileSync('git', ['-C', repo, ...argv], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  const refs = git(['for-each-ref', '--format=%(refname)']).trim().split('\n');
  const ref = flag('--ref', refs.find(x => x === 'refs/heads/entire/checkpoints/v1') || refs.find(x => x === 'refs/remotes/origin/entire/checkpoints/v1'));
  if (!ref || !refs.includes(ref)) throw new Error('No matching local checkpoint branch found. Fetch the checkpoint branch yourself, or download a transcript from Entire.');
  const files = git(['ls-tree', '-r', '--name-only', ref]).trim().split('\n').filter(x => /^[-\w/]+\/transcript\.jsonl$/.test(x));
  if (!files.length) throw new Error('No normalized transcript.jsonl files found on that branch.');
  if (files.length > 100) throw new Error('This branch has more than 100 transcripts. Export a smaller checkpoint selection.');
  let origin = '';
  try { origin = git(['remote', 'get-url', 'origin']).trim(); } catch { /* optional */ }
  const match = origin.match(/github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?$/);
  const repoName = match?.[1] || path.basename(repo);
  const sessions = [];
  let skipped = 0;
  for (const file of files) {
    const content = git(['show', `${ref}:${file}`]);
    const directory = path.posix.dirname(file);
    let meta = {};
    try { meta = JSON.parse(git(['show', `${ref}:${directory}/metadata.json`])); } catch { /* parse without optional metadata */ }
    const id = meta.session_id || directory;
    const records = content.split('\n').filter(x => x.trim()).map(x => JSON.parse(x));
    const bundle = { format: 'loop-radar/v1', repo: repoName, sessions: [{ id, title: `${meta.agent || 'Agent'} · ${id.slice(0, 8)}`, agent: meta.agent || 'Entire', source: `${ref}:${file}`, url: match ? `https://entire.com/gh/${repoName}/session/${id}` : '', events: records }] };
    const parsed = parseImport(JSON.stringify(bundle));
    for (const session of parsed.sessions) {
      if (!session.events.length) { skipped++; continue; }
      sessions.push({ ...session, repo: repoName, events: session.events.map(e => ({ id: e.id, sourceRecord: e.line, timestamp: e.timestamp, command: e.command, cwd: e.cwd, exitCode: e.exitCode, durationMs: e.durationMs, output: e.output, isError: e.status === 'failed' })) });
    }
  }
  const merged = mergeSessions(sessions);
  if (!merged.length) throw new Error('No explicit shell results found. This session may contain wrapped orchestration calls, which this MVP does not unpack.');
  const output = JSON.stringify({ format: 'loop-radar/v1', exportedAt: new Date().toISOString(), repo: repoName, sessions: merged }, null, 2);
  if (Buffer.byteLength(output) > 10 * 1024 * 1024) throw new Error('Export exceeds 10 MB. Use a smaller checkpoint selection.');
  writeFileSync(out, output, { flag: 'wx', mode: 0o600 });
  console.log(`Exported ${merged.length} sessions and ${merged.reduce((n, s) => n + s.events.length, 0)} shell results to ${out}. ${skipped} transcripts had no supported results. No data uploaded.`);
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Output file already exists. Choose a new filename.' : error.message);
  process.exitCode = 1;
}
