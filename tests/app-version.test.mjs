import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { appVersion, checkNotes, checkTag, checkUpgrade, stampVersion, writeArtifact } from '../scripts/app-version.mjs';

test('version comes from the app package and agrees with both lockfile fields', () => {
  const version = '0.2.0-rc.1';
  const lock = {version, packages: {'': {version}}};
  assert.equal(appVersion({version}, lock), version);
  for (const bad of ['v0.2.0', '0.02.0', '0.2', '0.2.0-rc.01', '1.0.0-..', null]) {
    assert.throws(() => appVersion({version:bad}, lock), /SemVer/);
  }
  assert.throws(() => appVersion({version}, {...lock, version:'0.1.0'}), /lock/);
  assert.throws(() => appVersion({version}, {...lock, packages:{}}), /lock/);
});

test('one marker per file, independent of the companion version and line endings', () => {
  const html = '<meta name="chemboard-version" content="0.1.0">';
  const doc = 'App [v0.1.0](../CHANGELOG.md)\r\nCompanion 1.0.0';
  assert.equal(stampVersion('index.html', html, '0.2.0'), html.replace('0.1.0','0.2.0'));
  assert.equal(stampVersion('connectors/README.md', doc, '0.2.0-rc.2'), doc.replace('0.1.0','0.2.0-rc.2'));
  assert.throws(() => stampVersion('index.html', html + html, '0.2.0'), /one app version/);
  assert.throws(() => stampVersion('README.md', 'Missing', '0.2.0'), /one app version/);
});

test('current version needs dated notes above older entries and a matching tag', () => {
  const notes = '## 0.2.0 - 2026-12-11\n\nNew tools\n## 0.1.0 - 2026-11-30\nInitial';
  checkNotes(notes.replaceAll('\n','\r\n'), '0.2.0');
  assert.throws(() => checkNotes(notes, '0.1.0'), /dated entry/);
  assert.throws(() => checkNotes(notes.replace('New tools',''), '0.2.0'), /dated entry/);
  checkTag('v0.2.0-rc.1','0.2.0-rc.1');
  assert.throws(() => checkTag('v0.2.0','0.2.0-rc.1'), /does not match/);
});

test('a changed main HTML advances in SemVer order, docs alone may keep their number', () => {
  checkUpgrade('0.1.0','0.2.0-rc.1',true);
  checkUpgrade('0.2.0-rc.2','0.2.0-rc.10',true);
  checkUpgrade('0.2.0-rc.10','0.2.0',true);
  checkUpgrade('0.2.0','0.2.0',false);
  assert.throws(() => checkUpgrade('0.2.0','0.2.0',true), /Increase/);
  assert.throws(() => checkUpgrade('0.2.0','0.2.0-rc.1',false), /Increase/);
});

test('repackaging is repeatable and cannot overwrite a different numbered file', async t => {
  const dir = await mkdtemp(join(tmpdir(),'chemboard-version-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const file = join(dir,'ChemBoard-v0.2.0.html');
  await writeArtifact(file,'original');
  await writeArtifact(file,'original');
  await assert.rejects(writeArtifact(file,'changed'), /different HTML/);
  assert.equal(await readFile(file,'utf8'),'original');
});
