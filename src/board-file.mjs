const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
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
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data) return null;
  if (data.lousaQuimica && Array.isArray(data.objects)) {
    return isObjectList(data.objects) ? { kind: 'clipboard', data } : null;
  }
  const doc = data.doc || data;
  if (!isBoardDocument(doc) || !restoreLessonSources(doc, data.lessonSources)) return null;
  return { kind: 'board', doc, assets: data.assets };
}

export function writeBoardFile(doc, assets, { includeScripts = true, makeId } = {}) {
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
  return JSON.stringify({
    app: 'lousa-quimica', v: 2, doc: { ...doc, pages }, assets,
    ...(lessonSources.length ? { lessonSources } : {})
  });
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function validStop(stop) {
  if (!Array.isArray(stop) || stop.length !== 4 || !stop.every(Number.isFinite)) return false;
  const width = stop[2] - stop[0];
  const height = stop[3] - stop[1];
  return Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
}

export function normalizeBoardDocument(doc, { defaultView, minScale, maxScale, defaultName, makeId, fitStop }) {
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
  }
}
