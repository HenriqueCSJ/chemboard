import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {pageNumbers,positions,sheets,lessonPages} from '../src/pdf-export.mjs';
import {groupInsertedPages,normalizeBoardDocument,readBoardFile,writeBoardFile} from '../src/board-file.mjs';
import {pdfWriter,webLink} from '../src/pdf-file.mjs';

test('PDF page ranges are one-based, validated, unique and in board order', () => {
  assert.deepEqual(pageNumbers('5, 1, 3–5, 2-3',5), [0,1,2,3,4]);
  for (const bad of ['', '0', '-1', '1.5', '3-1', '1-7', '1,', '1–', '1 2', 'a', '1'.repeat(850)]) {
    assert.equal(pageNumbers(bad,5),null);
  }
});

test('a nested JSON import gives each copy its own lessons and keeps split groups in board order', () => {
  let n = 0;
  const makeId = () => 'group-' + ++n;
  const part = [{objects:[]},{objects:[],lessonGroup:'same'},{objects:[]},{objects:[],lessonGroup:'same'}];
  const doc = {cur:0,pages:structuredClone(part)};
  for (let i = 0; i < 2; i++) {
    const copy = structuredClone(part);
    groupInsertedPages(copy,makeId);
    doc.pages.push(...copy);
  }
  const saved = readBoardFile(writeBoardFile(doc,{})).doc;
  for (const i of [0,1,4,5,8,9]) {
    saved.cur = i;
    assert.deepEqual(lessonPages(saved),[i,i+2]);
  }
});

test('old boards group adjacent lecture pages and ordered scenes without trusting a title or merging copies', () => {
  let n = 0;
  const makeId = () => 'id-' + ++n;
  const scene = (sceneIndex,identity={source:'a'}) => ({motionLesson:{kind:'scene',sceneIndex,...identity}});
  const doc = {pages:[{}, {lec:'one'}, {lec:'one'}, {lec:'two'}, scene(0),scene(1),scene(0),scene(1),
    scene(0,{sequenceId:'b'}),scene(1,{sequenceId:'b'}),{},scene(0,{}),scene(1,{})]
    .map(pg => ({objects:[],name:'Same title',...pg}))};
  const opts = {makeId,defaultView:()=>({ox:0,oy:0,s:1}),minScale:.1,maxScale:2};
  normalizeBoardDocument(doc,opts);
  const once = structuredClone(doc);
  normalizeBoardDocument(doc,opts);
  assert.deepEqual(doc,once);
  for (const indices of [[0,10,11,12],[1,2],[3],[4,5],[6,7],[8,9]]) {
    doc.cur = indices.at(-1);
    assert.deepEqual(lessonPages(doc),indices);
  }
});

test('summary looks backwards within each stop and opening never reveals a later cue', () => {
  const T = {base:[0,3],kmax:[2,1]};
  assert.deepEqual(positions(T,1,'summary'),[4,3]);
  assert.deepEqual(positions(T,1,'start'),[3]);
  assert.deepEqual(positions(T,0,'steps'),[0,1,2]);
});

test('PDF pairs the A4 frames and preserves an odd last frame without padding the screen PDF', () => {
  const screens = [1,2,3].map(n => ({label:'Página '+n, aspect:n === 2 ? .8 : 16/9}));
  const paper = sheets(screens,true);
  assert.deepEqual(paper.map(p => p.items.length),[2,1]);
  assert.deepEqual(paper[1].points,[595.276,841.89]);
  assert.deepEqual(sheets(screens,false).map(p => p.points),[[960,540],[768,960],[960,540]]);
});

test('PDF links accept HTTP(S) only and URLs never provide raw PDF operators', () => {
  for (const url of ['#local','file:///test','javascript:alert(0)','data:image/png,','https://a:b@site.test','x'.repeat(2049)]) {
    assert.equal(webLink(url),null);
  }
  assert.equal(webLink('https://site.test/a b'),'https://site.test/a%20b');
});

test('binary PDF offsets, Unicode outlines, link clipping, and size limit', async () => {
  const screen = {
    width:1, height:1, points:[120,90], label:'Revisão (2) → A',
    filter:'FlateDecode',data:new Blob([deflateSync(Buffer.from([0,255,64]))]),
    links:['https://site.test/abc(1)','javascript:alert(0)'].map(url => ({url,x1:.2,x2:.4,y1:.3,y2:.7})),
  };
  const file = pdfWriter();
  file.add(screen);
  file.add({...screen,links:[{...screen.links[0],x2:1.1}]});
  const pdf = file.finish();
  assert.equal(pdf.type,'application/pdf');
  const raw = Buffer.from(await pdf.arrayBuffer()).toString('latin1');
  assert.match(raw,/^%PDF-1.4/);
  assert.match(raw,/\/Type \/Pages \/Count 2 /);
  assert.match(raw,/\/Title <feff0052006500760069007300e3006f/);
  assert.equal(raw.match(/\/Subtype \/Link/g).length,1);
  assert.match(raw,/\/Rect \[24 27 48 63\]/);
  assert.doesNotMatch(raw,/site\.test|alert/);
  const offset = Number(raw.match(/startxref\n(\d+)\n%%EOF/)[1]);
  const [xref,range,zero,...entries] = raw.slice(offset).split(/\r?\n/);
  assert.equal(xref,'xref');
  assert.equal(zero,'0000000000 65535 f');
  const count = Number(range.split(' ')[1]);
  for (let id = 1; id < count; id++) {
    const start = Number(entries[id-1].slice(0,10));
    assert.ok(raw.startsWith(id + ' 0 obj\n',start));
  }
  assert.throws(() => pdfWriter(100).add(screen), RangeError);
  assert.throws(() => pdfWriter().finish(),/Empty PDF/);
});
