import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createZip } from '../lib/zip.ts';
import { exportBundle } from '../lib/export.ts';
import { validateProposal } from '../lib/engine.ts';
import { SAMPLE_FILES, SAMPLE_PROPOSAL, SAMPLE_REQUEST } from '../lib/sample.ts';

test('a standard ZIP reader validates checksums, names, Unicode, and exact file contents', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ripple-zip-test-'));
  try {
    const entries = [{ name: 'agenda.md', content: 'Monday — 10 AM\n' }, { name: 'café.txt', content: 'Meet in Hyderabad.\r\n' }];
    const archive = join(directory, 'bundle.zip');
    writeFileSync(archive, createZip(entries));
    const script = 'import zipfile,json,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps([{ "name":n,"content":z.read(n).decode("utf-8")} for n in z.namelist()]))';
    const decoded = JSON.parse(execFileSync('python3', ['-c', script, archive], { encoding: 'utf8' }));
    assert.deepEqual(decoded, entries);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('export applies only accepted edits and includes unresolved decisions', () => {
  const analysis = validateProposal(SAMPLE_PROPOSAL, SAMPLE_FILES, SAMPLE_REQUEST, 'sample');
  analysis.edits[0].status = 'accepted'; analysis.edits[1].status = 'rejected';
  const bundle = exportBundle(SAMPLE_FILES, analysis);
  assert.equal(bundle.entries.length, 4);
  const agenda = bundle.entries.find(e => e.name === 'workshop-agenda.md').content;
  assert.match(agenda, /Monday, 7 December/); assert.match(agenda, /4:00 PM – 6:00 PM/);
  const report = bundle.entries.find(e => e.name === bundle.reportName).content;
  assert.match(report, /Unresolved; original retained/); assert.match(report, /Curated sample demo/);
});

test('review report never overwrites a user document', () => {
  const files = [{ id:'note',name:'ripple-review.md',content:'Original note' }];
  const analysis = { summary:'',edits:[],decisions:[],warnings:[],source:'sample',request:'No changes' };
  const bundle = exportBundle(files, analysis);
  assert.equal(bundle.reportName, 'ripple-review-2.md'); assert.equal(bundle.entries[0].content, 'Original note');
});

test('ZIP rejects path traversal and duplicate names', () => {
  assert.throws(() => createZip([{ name:'../escape.txt',content:'bad' }]), /no paths/);
  assert.throws(() => createZip([{ name:'A.txt',content:'one' },{ name:'a.txt',content:'two' }]), /unique/);
});
