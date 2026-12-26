import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { MAX_BOARD_CUES, normalizeBoardDocument, readBoardFile, restoreSnapshot, snapshotDocument, writeBoardFile } from '../src/board-file.mjs';

const example = name => readFile(new URL(`../examples/${name}.json`, import.meta.url), 'utf8');

for (const name of ['animation-examples', 'scene-examples', 'ic677-simetria-molecular',
  'ic677-estado-solido', 'intermolecular-interactions']) {
  test(`round-trips ${name} including native cues and editable sources`, async () => {
    const data = await example(name);
    const original = readBoardFile(data);
    assert.equal(original.kind, 'board');
    const exported = writeBoardFile(original.doc, original.assets);
    assert.deepEqual(readBoardFile(exported), original);
    assert.equal(JSON.parse(exported).v, 2);
  });
}

test('packs a shared lesson source once and preserves page scripts, assets and input data', () => {
  const source = 'scene "Opening"';
  const doc = { v: 1, cur: 0, pages: [
    { objects: [{ t: 'image', asset: 'asset-1', stIn: [0, 2] }], script: 'step "Reveal"',
      motionLesson: { kind: 'scene', source, cues: [{ title: 'Opening' }] } },
    { objects: [], motionLesson: { kind: 'scene', source } }
  ] };
  const assets = { 'asset-1': 'data:image/png;base64,AA==' };
  const before = structuredClone(doc);
  const encoded = writeBoardFile(doc, assets);
  const packed = JSON.parse(encoded);
  assert.deepEqual(packed.lessonSources, [source]);
  assert.equal(packed.doc.pages[1].motionLesson.sourceIndex, 0);
  assert.equal(Object.hasOwn(packed.doc.pages[1].motionLesson, 'source'), false);
  assert.deepEqual(readBoardFile(encoded), { kind: 'board', doc, assets });
  assert.deepEqual(doc, before);
});

test('autosave shares lesson text without mutating pages or losing per-page edits', () => {
  const doc = { cur: 1, pages: ['first', 'second', 'first'].map((source, i) => ({
    objects: [{ t: 'text', text: String(i) }], script: 'page ' + i, motionLesson: { source, sceneIndex: i }
  })) };
  const before = structuredClone(doc);
  const saved = snapshotDocument(doc);
  assert.deepEqual(saved.lessonSources, ['first', 'second']);
  assert.deepEqual(saved.pages.map(p => p.motionLesson.sourceIndex), [0, 1, 0]);
  assert.ok(saved.pages.every(p => !Object.hasOwn(p.motionLesson, 'source')));
  assert.equal(saved.pages[1].objects, doc.pages[1].objects); // touch rollback uses list identity
  assert.deepEqual(doc, before);
  assert.deepEqual(restoreSnapshot(JSON.parse(JSON.stringify(saved))), before);
});

test('autosave accepts inline scripts from previous versions and rejects dangling references', () => {
  const legacy = { pages: [{ objects: [], motionLesson: { source: 'scene "Legacy"' } }] };
  assert.deepEqual(restoreSnapshot(structuredClone(legacy)), legacy);
  const plain = { pages: [{ objects: [] }] };
  assert.equal(snapshotDocument(plain), plain);
  assert.equal(restoreSnapshot({ pages: [{ objects: [], motionLesson: { sourceIndex: 0 } }] }), null);
});

test('omits editable sources while keeping compiled cues and shared lesson identity', () => {
  const doc = { pages: [
    { objects: [{ t: 'line', stIn: [0, 1] }], script: 'step "Find"',
      motionLesson: { kind: 'scene', source: 'scene "Shared"', cues: ['first'] } },
    { objects: [], motionLesson: { kind: 'scene', source: 'scene "Shared"', cues: ['second'] } },
    { objects: [], motionLesson: { kind: 'scene', source: 'scene "Other"', sequenceId: 'existing' } }
  ] };
  const before = structuredClone(doc);
  const encoded = writeBoardFile(doc, {}, { includeScripts: false, makeId: () => 'new-lesson-id' });
  assert.equal(Object.hasOwn(JSON.parse(encoded), 'lessonSources'), false);
  const [first, second, third] = readBoardFile(encoded).doc.pages;
  assert.deepEqual(first.objects, doc.pages[0].objects);
  assert.equal(Object.hasOwn(first, 'script'), false);
  assert.equal(first.scriptOmitted, true);
  assert.deepEqual(first.motionLesson, {
    kind: 'scene', cues: ['first'], sequenceId: 'new-lesson-id', sourceOmitted: true
  });
  assert.equal(second.motionLesson.sequenceId, first.motionLesson.sequenceId);
  assert.equal(third.motionLesson.sequenceId, 'existing');
  assert.deepEqual(doc, before);
});

test('accepts bare documents and clipboard files still supported by the board', () => {
  const bare = { v: 1, cur: 0, pages: [{ objects: [{ t: 'line' }] }] };
  const clipboard = { lousaQuimica: 1, objects: [{ t: 'line' }] };
  assert.deepEqual(readBoardFile(JSON.stringify(bare)), { kind: 'board', doc: bare, assets: undefined });
  assert.deepEqual(readBoardFile(JSON.stringify(clipboard)), { kind: 'clipboard', data: clipboard });
});

test('rejects malformed documents and unresolved source references', () => {
  for (const value of [
    null, [], { pages: [] }, { pages: [{ objects: [null] }] },
    { lousaQuimica: 1, objects: [{ missing: 'type' }] },
    { doc: { pages: [{ objects: [], motionLesson: { sourceIndex: 2 } }] }, lessonSources: ['source'] }
  ]) assert.equal(readBoardFile(JSON.stringify(value)), null);
  assert.equal(readBoardFile('{unfinished'), null);
});

test('bounds the parsed JSON structure while allowing punctuation inside strings', () => {
  const punctuation = '[{,"\\}]'.repeat(180000);
  const doc = {pages:[{objects:[{t:'text',s:punctuation}]}]};
  assert.deepEqual(readBoardFile(JSON.stringify(doc))?.doc,doc);
  const nested = '{"pages":[{"objects":[],"extra":'+'['.repeat(100)+'0'+']'.repeat(100)+'}]}';
  const wide = '{"pages":[{"objects":[],"extra":['+'0,'.repeat(1000000)+'0]}]}';
  assert.deepEqual(readBoardFile(nested),{kind:'limit',reason:'structure'});
  assert.deepEqual(readBoardFile(wide),{kind:'limit',reason:'structure'});
});

test('rejects sparse and cumulative timeline expansion before the document is opened', () => {
  const readPage = page => readBoardFile(JSON.stringify({pages:[page]}));
  assert.equal(readPage({objects:[{t:'text',stIn:[0,MAX_BOARD_CUES - 1]}]})?.kind,'board');
  const effects = [{t:'shape',fxDo:[{k:'paint',at:[0,1000000000]}]}];
  assert.deepEqual(readPage({objects:effects}),{kind:'limit',reason:'timeline'});
  const stops = [[0,0,500,500],[400,0,900,500]];
  const objects = [{t:'shape',stIn:[0,5000]},{t:'shape',fxLife:[{at:[1,4000]}]}];
  assert.deepEqual(readPage({stops,objects}),{kind:'limit',reason:'timeline'});
  assert.deepEqual(readBoardFile(JSON.stringify({lousaQuimica:true,objects:effects})),{kind:'limit',reason:'timeline'});
});

test('save checks the final wrapper and timeline against the same limits as open', () => {
  // The bare legacy document sits exactly at the depth limit. Its v2 wrapper adds a level.
  const extra = Array.from({length:93}).reduce(value => [value], 0);
  const doc = {pages:[{objects:[], extra}]};
  assert.equal(readBoardFile(JSON.stringify(doc)).kind, 'board');
  assert.throws(() => writeBoardFile(doc, {}), {name:'RangeError', reason:'structure'});

  const cue = {t:'text', stIn:[0, MAX_BOARD_CUES - 1]};
  const pages = [{objects:[]}, {objects:[cue]}];
  assert.deepEqual(readBoardFile(writeBoardFile({pages}, {})).doc.pages, pages);
  cue.stIn[1]++;
  assert.throws(() => writeBoardFile({pages}, {}), {name:'RangeError', reason:'timeline', pageIndex:1});
});

test('repairs metadata and fits the first valid camera stop on import', () => {
  let id = 0;
  const doc = { cur: 90, pages: [
    { id: 'original', name: 'First', objects: [], view: { ox: 10, oy: 20, s: 50 }, stops: [[0, 0, 0, 5]] },
    { id: 'original', objects: [], stops: [[0, 0, 50, 60]] },
    { objects: [], stops: [[-1e308, 0, 1e308, 3]] }
  ] };
  normalizeBoardDocument(doc, {
    defaultView: () => ({ ox: 100, oy: 50, s: 1 }), defaultName: 'Page',
    makeId: () => `new-${++id}`, minScale: 0.2, maxScale: 5,
    fitStop: (left, top, right, bottom) => ({ ox: (left + right) / 2, oy: (top + bottom) / 2, s: 2 })
  });
  assert.deepEqual(doc, { cur: 2, pages: [
    { id: 'original', name: 'First', objects: [], view: { ox: 10, oy: 20, s: 5 } },
    { id: 'new-1', name: 'Page', objects: [], stops: [[0, 0, 50, 60]], view: { ox: 25, oy: 30, s: 2 } },
    { id: 'new-2', name: 'Page', objects: [], view: { ox: 100, oy: 50, s: 1 } }
  ] });
});

test('restores the shared color of legacy scripted bonds while preserving other styles', () => {
  const color = '#253C4C';
  const atom = (id, extra = {}) => ({ t: 'atom', id, sc: 1, nm: 'molecule', c: color, ...extra });
  const bond = (id, b, extra = {}) => ({
    t: 'bond', id, a: 'left', b, sc: 1, nm: 'molecule', scAuthored: ['t', 'id'], ...extra
  });
  const atoms = [
    atom('left'), atom('right'), atom('different-color', { c: '#914B37' }),
    atom('different-name', { nm: 'neighbor' }), atom('manual', { sc: 0 }),
    atom('uncolored', { c: '' })
  ];
  const legacy = bond('legacy', 'right');
  const otherBonds = [
    bond('already-colored', 'right', { c: '#091D2F' }),
    bond('authored-default', 'right', { scAuthored: ['t', 'id', 'c'] }),
    bond('ordinary', 'right', { sc: 0 }),
    bond('mixed-colors', 'different-color'),
    bond('across-molecules', 'different-name'),
    bond('manual-endpoint', 'manual'),
    bond('uncolored-endpoint', 'uncolored'),
    bond('missing-endpoint', 'absent')
  ];
  const expectedAtoms = structuredClone(atoms);
  const expectedLegacy = { ...legacy, c: color, scAuthored: ['t', 'id', 'c'] };
  const expectedOtherBonds = structuredClone(otherBonds);
  const doc = { cur: 0, pages: [
    { id: 'demo', name: 'Page', objects: [...atoms, legacy, ...otherBonds] }
  ] };
  const options = {
    defaultView: () => ({ ox: 0, oy: 0, s: 1 }), defaultName: 'Page',
    minScale: 0.2, maxScale: 5, makeId: () => 'demo'
  };

  normalizeBoardDocument(doc, options);
  normalizeBoardDocument(doc, options);
  assert.deepEqual(doc.pages[0].objects, [
    ...expectedAtoms, expectedLegacy, ...expectedOtherBonds
  ]);
});
