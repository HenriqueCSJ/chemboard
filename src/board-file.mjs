const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const MAX_BOARD_FILE_BYTES = 64 * 1024 * 1024;
export const MAX_BOARD_CUES = 8192;
const MAX_JSON_DEPTH = 96;
const MAX_JSON_STRUCTURE = 1000000;

// Count container entries before JSON.parse creates objects. Long media strings count once.
function boardTextInBudget(text) {
  if (text.length > MAX_BOARD_FILE_BYTES) return false;
  let depth = 0, structure = 0, inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (inString) {
      if (ch === 92) i++;
      else if (ch === 34) inString = false;
    } else if (ch === 34) inString = true;
    else if (ch === 123 || ch === 91) {
      if (++depth > MAX_JSON_DEPTH || ++structure > MAX_JSON_STRUCTURE) return false;
    } else if (ch === 125 || ch === 93) depth--;
    else if (ch === 44 && ++structure > MAX_JSON_STRUCTURE) return false;
  }
  return true;
}

function pageTimelineInBudget(page) {
  const stops = Math.max(1, Array.isArray(page.stops) ? page.stops.length : 0);
  if (stops > MAX_BOARD_CUES) return false;
  const maxStep = new Uint16Array(stops);
  let slots = stops;
  const count = (cue, after = 0) => {
    if (!Array.isArray(cue)) return true;
    const numeric = value => typeof value === 'number' || typeof value === 'string' ? (Number(value) || 0) : 0;
    const stop = Math.min(stops - 1, Math.max(0, numeric(cue[0]) | 0));
    const step = Math.max(0, Math.trunc(numeric(cue[1])) + after);
    if (step <= maxStep[stop]) return true;
    slots += step - maxStep[stop];
    if (slots > MAX_BOARD_CUES) return false;
    maxStep[stop] = step;
    return true;
  };
  for (const o of page.objects) {
    if (!count(o.stIn) || !count(o.stOut) || !count(o.stDim)) return false;
    const stages = Array.isArray(o.build) && o.build.length;
    const columns = Array.isArray(o.cols) ? o.cols.length : 0;
    const after = o.t === 'mo' ? (stages || columns + 2) - 1 : 0;
    if (!count(o.stPlay, after)) return false;
    for (const track of [o.fxDo, o.fxLife]) {
      if (Array.isArray(track) && track.some(effect => !count(effect?.at))) return false;
    }
  }
  return !Array.isArray(page.scriptCues) || page.scriptCues.every(cue => count(cue?.at));
}

export const isObjectList = objects => Array.isArray(objects) &&
  objects.every(object => isRecord(object) && typeof object.t === 'string');

export function isBoardDocument(doc) {
  return isRecord(doc) && Array.isArray(doc.pages) && doc.pages.length > 0 &&
    doc.pages.every(page => isRecord(page) && isObjectList(page.objects));
}

function restoreLessonSources(doc, sources) {
  for (const page of doc.pages) {
    const lesson = page.motionLesson;
    if (!isRecord(lesson) || !Object.hasOwn(lesson, 'sourceIndex')) continue;
    const index = lesson.sourceIndex;
    if (!Array.isArray(sources) || !Number.isSafeInteger(index) || index < 0 ||
        typeof sources[index] !== 'string' || !sources[index]) return false;
    lesson.source = sources[index];
    delete lesson.sourceIndex;
  }
  return true;
}

export function readBoardFile(text) {
  if (typeof text !== 'string') return null;
  if (!boardTextInBudget(text)) return { kind: 'limit', reason: 'structure' };
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data) return null;
  if (data.lousaQuimica && Array.isArray(data.objects)) {
    if (!isObjectList(data.objects)) return null;
    if (!pageTimelineInBudget(data)) return { kind: 'limit', reason: 'timeline' };
    return { kind: 'clipboard', data };
  }
  const doc = data.doc || data;
  if (!isBoardDocument(doc) || !restoreLessonSources(doc, data.lessonSources)) return null;
  if (!doc.pages.every(pageTimelineInBudget)) return { kind: 'limit', reason: 'timeline' };
  return { kind: 'board', doc, assets: data.assets };
}

function packLessonSources(doc, { includeScripts = true, makeId } = {}) {
  const lessonSources = [];
  const sourceIndices = new Map();
  const sequenceIds = new Map();
  const pages = doc.pages.map(page => {
    const copy = { ...page };
    if (!includeScripts && copy.script) {
      copy.scriptOmitted = true;
      delete copy.script;
    }
    const lesson = copy.motionLesson;
    const source = lesson?.source;
    if (!source) return copy;
    if (includeScripts && typeof source !== 'string') return copy;
    copy.motionLesson = { ...lesson };
    delete copy.motionLesson.source;
    if (includeScripts) {
      if (!sourceIndices.has(source)) {
        sourceIndices.set(source, lessonSources.length);
        lessonSources.push(source);
      }
      copy.motionLesson.sourceIndex = sourceIndices.get(source);
    } else {
      if (lesson.kind === 'scene' && !lesson.sequenceId) {
        if (!sequenceIds.has(source)) sequenceIds.set(source, makeId());
        copy.motionLesson.sequenceId = sequenceIds.get(source);
      }
      copy.motionLesson.sourceOmitted = true;
    }
    return copy;
  });
  return { doc: { ...doc, pages }, lessonSources };
}

// Keep autosave's bare-document shape. As in a v2 file, a shared script
// occupies one string even when a lesson spans many pages.
export function snapshotDocument(doc) {
  if (!doc.pages.some(page => page.motionLesson?.source)) return doc;
  const packed = packLessonSources(doc);
  return { ...packed.doc, lessonSources: packed.lessonSources };
}

// Only called on a freshly parsed snapshot. Legacy snapshots have inline sources.
export function restoreSnapshot(doc) {
  if (!isBoardDocument(doc) || !restoreLessonSources(doc, doc.lessonSources)) return null;
  delete doc.lessonSources;
  return doc;
}

export function writeBoardFile(doc, assets, options) {
  const pageIndex = doc.pages.findIndex(page => !pageTimelineInBudget(page));
  if (pageIndex >= 0) {
    throw Object.assign(new RangeError('Too many steps on one page'), { reason: 'timeline', pageIndex });
  }
  const { doc: packed, lessonSources } = packLessonSources(doc, options);
  const text = JSON.stringify({
    app: 'lousa-quimica', v: 2, doc: packed, assets,
    ...(lessonSources.length ? { lessonSources } : {})
  });
  // Check the packed envelope, including assets, without parsing a second copy.
  if (!boardTextInBudget(text)) {
    throw Object.assign(new RangeError('Board file exceeds the JSON budget'), {
      reason: text.length > MAX_BOARD_FILE_BYTES ? 'file' : 'structure'
    });
  }
  return text;
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function validStop(stop) {
  if (!Array.isArray(stop) || stop.length !== 4 || !stop.every(Number.isFinite)) return false;
  const width = stop[2] - stop[0];
  const height = stop[3] - stop[1];
  return Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
}

function restoreScriptedBondColors(objects) {
  const coloredAtoms = new Map();
  for (const atom of objects) {
    if (atom.t === 'atom' && atom.sc && atom.nm && typeof atom.c === 'string' && atom.c) {
      coloredAtoms.set(atom.id, atom);
    }
  }
  if (!coloredAtoms.size) return;

  for (const bond of objects) {
    if (bond.t !== 'bond' || !bond.sc || !bond.nm || bond.c) continue;
    const authored = Array.isArray(bond.scAuthored) ? bond.scAuthored : null;
    if (authored?.includes('c')) continue;
    const left = coloredAtoms.get(bond.a), right = coloredAtoms.get(bond.b);
    if (left?.nm === bond.nm && right?.nm === bond.nm && left.c === right.c) {
      bond.c = left.c;
      authored?.push('c');
    }
  }
}

// A lesson instance is independent of animation sequence IDs. Copies of the
// same script must stay separate, including after appending a saved board.
export function groupInsertedPages(pages, makeId) {
  const groups = new Map();
  for (const page of pages) {
    const key = page.lessonGroup;
    if (!groups.has(key)) groups.set(key, makeId());
    page.lessonGroup = groups.get(key);
  }
}

// Older boards have no insertion IDs. Only infer boundaries from recorded
// lecture IDs or ordered scenes, never from titles or drawing styles.
function restoreLessonGroups(pages, makeId) {
  let previous;
  for (const page of pages) {
    if (typeof page.lessonGroup === 'string' && page.lessonGroup) {
      previous = undefined;
      continue;
    }
    delete page.lessonGroup;
    const a = previous?.motionLesson, b = page.motionLesson;
    const lecture = typeof page.lec === 'string' && page.lec;
    const sequence = b?.sequenceId || b?.source;
    const scene = b?.kind === 'scene' && Number.isSafeInteger(b.sceneIndex) &&
      typeof sequence === 'string' && sequence.length > 0;
    if (lecture || scene) {
      const continues = scene
        ? a?.kind === 'scene' && a.sceneIndex + 1 === b.sceneIndex && previous.lec === page.lec &&
          (b.sequenceId || a.sequenceId ? a.sequenceId === b.sequenceId : a.source === b.source)
        : previous?.lec === lecture && a?.kind !== 'scene';
      page.lessonGroup = continues && previous.lessonGroup ? previous.lessonGroup : makeId();
    }
    previous = page;
  }
}

export function normalizeBoardDocument(doc, { defaultView, minScale, maxScale, defaultName, makeId, fitStop }) {
  restoreLessonGroups(doc.pages, makeId);
  doc.cur = Number.isSafeInteger(doc.cur) ? clamp(doc.cur, 0, doc.pages.length - 1) : 0;
  const pageIds = new Set();
  for (const page of doc.pages) {
    const view = page.view;
    if (!view || ![view.s, view.ox, view.oy].every(Number.isFinite) || view.s <= 0) {
      page.view = defaultView();
    } else {
      view.s = clamp(view.s, minScale, maxScale);
    }
    if (typeof page.name !== 'string' || !page.name) page.name = defaultName;
    if (typeof page.id !== 'string' || !page.id || pageIds.has(page.id)) page.id = makeId();
    pageIds.add(page.id);
    if (page.stops && !(Array.isArray(page.stops) && page.stops.every(validStop))) delete page.stops;
    if (fitStop && page.stops?.length) page.view = fitStop(...page.stops[0]);
    restoreScriptedBondColors(page.objects);
  }
}
