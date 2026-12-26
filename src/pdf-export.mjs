import {encodeSheet, pdfWriter} from './pdf-file.mjs';

// Range selectors always follow the order in the board, even for overlaps.
export function pageNumbers(text, total) {
  const selected = new Set();
  if (text.length > 800) return null;
  for (const item of text.split(',')) {
    const match = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(item);
    if (!match) return null;
    const first = Number(match[1]), last = Number(match[2] ?? first);
    if (first < 1 || first > last || last > total) return null;
    for (let n = first; n <= last; n++) selected.add(n - 1);
  }
  return [...selected].sort((a,b) => a-b);
}

// A second lesson can be inserted in the middle of the first one. Select by
// membership, in board order, rather than spanning the first and last index.
export function lessonPages(doc) {
  const group = doc.pages[doc.cur].lessonGroup;
  const indices = [];
  doc.pages.forEach((page, i) => {
    if (page.lessonGroup === group) indices.push(i);
  });
  return indices;
}

export function positions(timeline, stop, mode) {
  const base = timeline.base[stop], count = timeline.kmax[stop] + 1;
  if (mode === 'start') return [base];
  const steps = Array.from({length:count}, (_,i) => base + i);
  return mode === 'summary' ? steps.reverse() : steps;
}

function fit(bounds) {
  const {x1,y1,x2,y2} = bounds;
  const pad = Math.max(16, Math.max(x2-x1,y2-y1) * .04);
  return [x1-pad, y1-pad, x2+pad, y2+pad];
}

const turn = () => new Promise(resolve => setTimeout(resolve, 0));

async function imageReady(image,signal) {
  if (!image) return false;
  let timer, stop;
  try {
    await Promise.race([
      image.decode().catch(() => {}),
      new Promise(resolve => {
        stop = resolve;
        timer = setTimeout(resolve,12000);
        signal.addEventListener('abort',stop,{once:true});
      }),
    ]);
    signal.throwIfAborted();
    return image.complete && image.naturalWidth && !image._failed;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort',stop);
  }
}

async function prepare({doc,screen,t,assetImage,timeline,uid,frame}, indices, mode, signal, progress) {
  const frames = [], ready = new Set();
  const probe = document.createElement('canvas');
  const ctx = probe.getContext('2d', {willReadFrequently:true});
  let bytes = 0, work = 0, checks = 0;
  const limit = () => new RangeError('PDF');
  if (indices.length > 200) throw limit();
  await document.fonts?.ready;
  try {
    for (const [i,index] of indices.entries()) {
      signal.throwIfAborted();
      const source = doc.pages[index];
      if (!source.objects.length) continue;
      if (source.objects.length > 10000) throw limit();
      const json = JSON.stringify(source.objects);
      bytes += json.length * 2;
      if (bytes > 24 * 1024 * 1024) throw limit();
      const pg = {...source, id:uid(), objects:JSON.parse(json)};
      for (const o of pg.objects) if (o.t === 'link') o._pdf = true;
      const T = timeline(pg);
      const current = mode === 'screen' ? screen : null;
      for (let stop = 0; stop < T.NS; stop++) {
        if (current && T.pos[current.p][0] !== stop) continue;
        const fixed = current?.rect || pg.stops?.[stop];
        const candidates = [];
        let union = null, previous = null;
        for (const p of current ? [current.p] : positions(T,stop,mode)) {
          work += pg.objects.length;
          if (++checks > 600 || work > 350000) throw limit();
          if (checks === 1 || checks % 4 === 0) {
            progress(i+1,indices.length);
            await turn();
          }
          signal.throwIfAborted();
          const item = {pg, timeline:T, p, index, stop};
          const {bounds,images,video} = frame(item,null,fixed);
          if (!bounds) continue;
          if (video) throw new Error(t('A página ','Page ') + (index+1) +
            t(' contém vídeo. Selecione outras páginas ou use uma imagem do vídeo.',
              ' contains a video. Select other pages or use a still image.'));
          for (const id of images) {
            if (ready.has(id)) continue;
            if (!await imageReady(assetImage(id),signal)) {
              throw new Error(t('Falta uma imagem na página ','Missing image on page ') + (index+1) +
                t('. Insira uma cópia local e tente novamente.', '. Insert a local copy and try again.'));
            }
            ready.add(id);
          }
          union = !union ? bounds : {
            x1:Math.min(union.x1,bounds.x1), y1:Math.min(union.y1,bounds.y1),
            x2:Math.max(union.x2,bounds.x2), y2:Math.max(union.y2,bounds.y2),
          };
          // A summary walks backwards and stops at the last non-blank screen.
          if (mode === 'summary') {
            if (keep(item,fixed || fit(bounds))) break;
          } else candidates.push(item);
        }
        // Hold the camera still while the class follows each step.
        if (candidates.length) {
          const rect = fixed || fit(union);
          for (const item of candidates) {
            if (item.p % 4 === 0) await turn();
            signal.throwIfAborted();
            keep(item,rect);
          }
        }
        function keep(item,rect) {
          const [l,u,r,b] = rect;
          if (!Number.isFinite((r-l)/(b-u)) || !(r>l && b>u)) throw limit();
          const aspect = Math.max(.625,Math.min(2,(r-l)/(b-u)));
          const w = Math.round(512 * Math.min(1,aspect)), h = Math.round(w / aspect);
          probe.width = w; probe.height = h;
          frame(item,ctx,rect,{x:0,y:0,w,h});
          const pixels = new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer);
          if (pixels.every(px => px === pixels[0])) return false;
          if (previous && pixels.every((px,j) => px === previous[j])) return false;
          previous = pixels;
          const step = item.timeline.pos[item.p][1];
          const name = String(pg.name || t('Página ','Page ') + (index+1)).slice(0,120);
          const label = [name];
          if (T.NS > 1) label.push(t('Parada ','Stop ') + (stop+1));
          if (T.kmax[stop]) label.push(t('Passo ','Step ') + (step+1));
          frames.push({...item,rect,aspect,label:label.join(' · ')});
          if (frames.length > 200) throw limit();
          return true;
        }
      }
    }
    if (!frames.length) throw new Error(mode === 'start'
      ? t('O início está vazio. Escolha Resumo ou Passo a passo.','The opening is blank. Choose Summary or Step by step.')
      : t('Não há conteúdo visível nas páginas escolhidas.','No visible content on the selected pages.'));
    return frames;
  } finally { probe.width = probe.height = 0; }
}

export function sheets(frames,paper) {
  const result = [];
  const size = paper ? 2 : 1;
  for (let i = 0; i < frames.length; i += size) {
    const items = frames.slice(i,i+size);
    const aspect = items[0].aspect;
    const points = paper ? [595.276,841.89] : [960*Math.min(1,aspect),960*Math.min(1,1/aspect)];
    result.push({items,points,paper,label:items.map(item => item.label).join(' / ')});
  }
  return result;
}

// Preview and download share one compositor. The screen version is borderless.
// A4 reserves two equal areas, each with its own caption and writing lines.
function paint(canvas,sheet,index,total,frame,preview) {
  const {points,items,paper} = sheet;
  const scale = (preview ? 940 : paper ? 2339 : 2304) / Math.max(...points);
  const w = canvas.width = Math.round(points[0] * scale);
  const h = canvas.height = Math.round(points[1] * scale);
  const c = canvas.getContext('2d',{alpha:false,willReadFrequently:!preview});
  const links = [];
  if (!paper) {
    const item = items[0];
    links.push(...frame(item,c,item.rect,{x:0,y:0,w,h}));
  } else {
    c.fillStyle = '#fff'; c.fillRect(0,0,w,h);
    const margin = Math.round(w * .057), width = w - margin*2;
    c.lineWidth = Math.max(1,scale * .65);
    c.textBaseline = 'middle';
    for (let j = 0; j < items.length; j++) {
      const item = items[j], top = Math.round(h * (.046+j*.474));
      c.fillStyle = '#245c77'; c.font = 'bold ' + Math.round(scale*11) + 'px sans-serif';
      c.fillText(String(index*2+j+1).padStart(2,'0'),margin,top);
      c.fillStyle = '#15263d'; c.font = '600 ' + Math.round(scale*11) + 'px sans-serif';
      c.fillText(item.label,margin+scale*25,top,width-scale*25);
      const area = Math.round(h*.338);
      const fw = Math.min(width,Math.round(area*item.aspect)), fh = Math.round(fw/item.aspect);
      const x = Math.round((w-fw)/2), y = Math.round(top + h*.018 + (area-fh)/2);
      links.push(...frame(item,c,item.rect,{x,y,w:fw,h:fh}));
      c.strokeStyle = '#d7dfe7';
      c.strokeRect(x,y,fw,fh);
      c.beginPath();
      for (let r = 0; r < 3; r++) {
        const line = Math.round(top+h*(.384+r*.027));
        c.moveTo(margin,line); c.lineTo(w-margin,line);
      }
      c.stroke();
    }
    c.fillStyle = '#51667b'; c.font = Math.round(scale*9) + 'px sans-serif';
    c.textAlign = 'right'; c.fillText((index+1) + ' / ' + total,w-margin,h*.978);
  }
  return {width:w,height:h,points,label:sheet.label,links};
}

export function open(api) {
  const {doc,t,h,icon,modal,closeModal,saveFile,frame} = api;
  const options = (name,values) => h('select',{class:'tinput','aria-label':name},
    ...values.map(([value,label]) => h('option',{value},label)));
  const field = (name,control) => h('label',{class:'pdf-field'},name,control);
  const pagesLabel = t('Páginas','Pages'), modeLabel = t('Conteúdo','Content'), layoutLabel = t('Formato','Layout');
  const lesson = lessonPages(doc);
  const first = lesson[0] + 1, last = lesson.at(-1) + 1;
  const span = first === last ? first : last - first + 1 === lesson.length
    ? first + '–' + last : lesson.length + t(' páginas',' pages');
  const scope = options(pagesLabel,[
    ...(lesson.length < doc.pages.length ? [['lesson',t('Aula atual','Current lesson') + ' (' + span + ')']] : []),
    ['all',t('Todas as páginas','All pages')],
    ['current',t('Página atual','Current page') + ' (' + (doc.cur+1) + ')'],
    ...(api.screen ? [['screen',t('Tela atual com zoom','Current screen at this zoom')]] : []),
    ['range',t('Escolher páginas…','Choose pages…')],
  ]);
  const example = doc.pages.length >= 5 ? '1, 3–5' : doc.pages.length > 1 ? '1–' + doc.pages.length : '1';
  const range = h('input',{class:'tinput',type:'text',placeholder:example,maxlength:800,hidden:true,
    'aria-label':t('Números das páginas','Page numbers')});
  const mode = options(modeLabel,[
    ['summary',t('Resumo','Summary')],
    ['steps',t('Passo a passo','Step by step')],
    ['start',t('Só o início','Opening only')],
  ]);
  const layout = options(layoutLabel,[
    ['screen',t('Uma tela por página','One screen per page')],
    ['paper',t('A4 com anotações','A4 with note lines')],
  ]);
  const help = h('p',{class:'mtext'});
  const status = h('div',{class:'pdf-status',role:'status'});
  const progress = h('progress',{hidden:true,'aria-label':t('Gerando PDF','Creating PDF')});
  const preview = h('canvas',{'aria-label':t('Prévia do PDF','PDF preview'),hidden:true});
  const count = h('span',{'aria-live':'polite'});
  const caption = h('div',{class:'pdf-caption',dir:'auto'});
  const prev = h('button',{class:'ibtn',html:icon('left'),'aria-label':t('Página anterior do PDF','Previous PDF page'),onclick:() => show(-1)});
  const next = h('button',{class:'ibtn',html:icon('right'),'aria-label':t('Próxima página do PDF','Next PDF page'),onclick:() => show(1)});
  const pager = h('div',{class:'pdf-pager'},prev,count,next);
  const download = h('button',{class:'btn',onclick:save,disabled:true},t('Baixar PDF','Download PDF'));
  const cancel = h('button',{class:'btn ghost',onclick:closeModal},t('Cancelar','Cancel'));
  const modeField = field(modeLabel,mode);
  const fields = h('div',{class:'pdf-fields'},field(pagesLabel,scope),range,
    modeField,help,field(layoutLabel,layout),progress,status);
  const panel = h('div',{class:'pdf-preview'},caption,h('div',{class:'pdf-sheet'},preview),pager);
  const dialog = modal(t('Exportar PDF','Export PDF'),h('div',{class:'pdf-body'},fields,panel),[cancel,download],'pdf-dialog');
  let controller, timer, frames = [], pages = [], position = 0, saving = false;
  const observer = new MutationObserver(() => {
    if (dialog.isConnected) return;
    observer.disconnect();
    clearTimeout(timer);
    controller?.abort();
    preview.width = preview.height = 0;
  });
  observer.observe(document.body,{childList:true});
  function message(error) {
    if (error.name === 'SecurityError') return t('Uma imagem externa bloqueou a exportação. Insira uma cópia local.',
      'An external image blocked export. Insert a local copy.');
    if (error instanceof RangeError) return t('O PDF ficou grande demais. Escolha menos páginas ou use Resumo.',
      'This PDF is too large. Select fewer pages or use Summary.');
    return error.message || t('Não foi possível criar o PDF.','Could not create the PDF.');
  }
  function show(delta) {
    position = Math.max(0,Math.min(pages.length-1,position+delta));
    prev.disabled = !position;
    next.disabled = position+1 >= pages.length;
    count.textContent = pages.length ? (position+1) + ' / ' + pages.length : '—';
    preview.hidden = !pages.length;
    caption.hidden = !pages.length || pages[position].paper;
    caption.textContent = caption.hidden ? '' : pages[position].label;
    caption.title = caption.textContent;
    if (pages.length) {
      try { paint(preview,pages[position],position,pages.length,frame,true); }
      catch (error) { preview.hidden = true; status.textContent = message(error); download.disabled = true; }
    }
  }
  function arrange() {
    if (!frames.length) return;
    pages = sheets(frames,layout.value === 'paper');
    position = 0;
    download.disabled = false;
    status.textContent = frames.length + (frames.length === 1 ? t(' tela',' screen') : t(' telas',' screens')) +
      ' · ' + pages.length + (pages.length === 1 ? t(' página de PDF',' PDF page') : t(' páginas de PDF',' PDF pages'));
    show(0);
  }
  async function refresh() {
    clearTimeout(timer);
    controller?.abort();
    controller = new AbortController();
    const {signal} = controller;
    frames = []; pages = []; show(0);
    download.disabled = true;
    const current = scope.value === 'screen';
    modeField.hidden = current;
    help.textContent = current
      ? t('Mantém o zoom e o passo atual, sem as ferramentas.','Keeps this zoom and step without the toolbars.')
      : mode.value === 'steps'
      ? t('Mostra cada passo concluído. Pula telas vazias e repetições seguidas na mesma parada.',
          'Shows each completed step. Skips blank screens and consecutive repeats within a stop.')
      : mode.value === 'start'
      ? t('Apenas a primeira posição de cada parada. Confira a prévia antes de distribuir exercícios.',
          'Only the first position at each stop. Check the preview before sharing exercises.')
      : t('Usa o último passo visível de cada parada. Sem paradas, enquadra o conteúdo da página.',
          'Uses the last visible step at each stop. Without stops, it fits the page content.');
    const indices = scope.value === 'range' ? pageNumbers(range.value,doc.pages.length)
      : scope.value === 'lesson' ? lesson
      : current || scope.value === 'current' ? [doc.cur] : doc.pages.map((_,i) => i);
    if (!indices) {
      status.textContent = t('Indique páginas de 1 a ','Enter pages from 1 to ') + doc.pages.length + t(', por exemplo ',', e.g. ') + example + '.';
      return;
    }
    status.textContent = t('Preparando a prévia…','Preparing preview…');
    try {
      const result = await prepare(api,indices,current ? 'screen' : mode.value,signal,(i,n) => {
        status.textContent = t('Preparando página ','Preparing page ') + i + ' / ' + n;
      });
      if (signal.aborted) return;
      frames = result;
      arrange();
    } catch (e) {
      if (!signal.aborted) status.textContent = message(e);
    }
  }
  async function save() {
    if (saving || !pages.length) return;
    saving = true;
    const {signal} = controller;
    const controls = [scope,range,mode,layout,download];
    controls.forEach(el => { el.disabled = true; });
    progress.max = pages.length; progress.value = 0; progress.hidden = false;
    const canvas = document.createElement('canvas');
    try {
      const pdf = pdfWriter();
      for (const [i,sheet] of pages.entries()) {
        status.textContent = t('Gerando PDF… ','Creating PDF… ') + (i+1) + ' / ' + pages.length;
        await turn();
        signal.throwIfAborted();
        const info = paint(canvas,sheet,i,pages.length,frame,false);
        const encoded = await encodeSheet(canvas);
        signal.throwIfAborted();
        pdf.add({...info,...encoded});
        progress.value = i+1;
      }
      const name = scope.value === 'lesson' || frames[0].index === frames.at(-1).index ? frames[0].pg.name : 'ChemBoard';
      const file = String(name || '').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,100) || 'ChemBoard';
      const variant = scope.value === 'screen' ? t('Tela','Screen')
        : mode.value === 'start' ? t('Inicio','Opening')
        : mode.value === 'steps' ? t('Passos','Steps') : t('Resumo','Summary');
      const filename = file + '-' + variant + (pages[0].paper ? '-A4' : '') + '.pdf';
      const saved = await saveFile(filename,pdf.finish());
      if (saved && dialog.isConnected) closeModal();
      else if (dialog.isConnected) arrange();
    } catch (e) {
      if (!signal.aborted) status.textContent = message(e);
    } finally {
      canvas.width = canvas.height = 0;
      progress.hidden = true;
      controls.forEach(el => { el.disabled = false; });
      saving = false;
    }
  }
  scope.onchange = () => {
    range.hidden = scope.value !== 'range';
    if (!range.hidden) range.focus();
    refresh();
  };
  range.oninput = () => {
    clearTimeout(timer);
    controller?.abort();
    frames = []; pages = []; show(0);
    download.disabled = true;
    timer = setTimeout(refresh,220);
  };
  mode.onchange = refresh;
  layout.onchange = arrange;
  refresh();
  scope.focus({preventScroll:true});
}
