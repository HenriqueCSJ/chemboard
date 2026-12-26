import {readFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import {test,expect} from '@playwright/test';
import {currentPage,importPages,openOfflineBoard,rect} from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);
test.afterEach(async ({page}) => { expect(await page.pageErrors()).toEqual([]); });

async function openPDF(page) {
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Exportar PDF…',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Exportar PDF',exact:true});
  await expect(dialog).toBeVisible();
  return dialog;
}

async function downloadPDF(page,dialog,suffix = '.pdf') {
  const event = page.waitForEvent('download');
  await dialog.getByRole('button',{name:'Baixar PDF'}).click();
  const download = await event;
  expect(download.suggestedFilename().endsWith(suffix)).toBe(true);
  const raw = (await readFile(await download.path())).toString('latin1');
  expect(raw).toMatch(/^%PDF-1\.4/);
  expect(raw).toMatch(/\n%%EOF\n$/);
  await expect(dialog).toBeHidden();
  return raw;
}

// Check a rendered pixel of the actual PDF, independently from the preview.
function sample(raw, x, y) {
  const image = /\/Subtype \/Image \/Width (\d+) \/Height (\d+) .*?\/FlateDecode \/Length (\d+) >>\nstream\n/.exec(raw);
  const start = image.index + image[0].length;
  const data = inflateSync(Buffer.from(raw.slice(start,start + Number(image[3])),'latin1'));
  const width = Number(image[1]), height = Number(image[2]);
  const offset = 3 * (Math.floor(width*x) + Math.floor(height*y)*width);
  return data.subarray(offset,offset+3).toString('hex');
}

test('PDF shows the last nonblank cue or only the question, with no change to the board',async ({page}) => {
  await importPages(page,{
    name:'Exercício', stops:[[0,0,1000,500]], presentationBg:'#192231',
    objects:[
      rect('question',100,{stOut:[0,3]}),
      rect('answer',600,{c:'#bc181c',stIn:[0,1],stOut:[0,3]}),
    ],
    scriptCues:[{at:[0,2]}],
  },{});
  const before = await currentPage(page);
  let dialog = await openPDF(page);
  await expect(dialog.getByRole('status')).toHaveText('1 tela · 1 página de PDF');
  const summary = await downloadPDF(page,dialog,'-Resumo.pdf');
  expect(summary).toContain('/Count 1 ');
  expect(sample(summary,.65,.6)).toBe('bc181c');
  dialog = await openPDF(page);
  await dialog.getByLabel('Conteúdo').selectOption('start');
  await expect(dialog.getByRole('status')).toHaveText('1 tela · 1 página de PDF');
  const opening = await downloadPDF(page,dialog,'-Inicio.pdf');
  expect(sample(opening,.65,.6)).toBe('192231');
  expect(sample(opening,.17,.6)).toBe('008844');
  expect(await currentPage(page)).toEqual(before);
});

test('PDF preserves the camera stops, skips repeated steps and pairs screens on A4',async ({page}) => {
  await page.setViewportSize({width:820,height:1180});
  await importPages(page,{
    stops:[[0,0,1000,500],[1200,0,2200,500]],
    objects:[
      rect('left',100),
      rect('later',420,{stIn:[0,1]}),
      rect('right',1800),
      {id:'card',t:'link',url:'https://example.org/lesson',title:'Lesson',x:1300,y:100,w:320,h:70},
    ],
    scriptCues:[{at:[0,2]}],
  },{objects:[rect('other')]});
  const dialog = await openPDF(page);
  const status = dialog.getByRole('status');
  await expect(status).toHaveText('3 telas · 3 páginas de PDF');
  await dialog.getByLabel('Páginas',{exact:true}).selectOption('range');
  await dialog.getByLabel('Números das páginas').fill('0, 2');
  await expect(dialog.getByRole('button',{name:'Baixar PDF'})).toBeDisabled();
  await dialog.getByLabel('Números das páginas').fill('1, 1');
  await dialog.getByLabel('Conteúdo').selectOption('steps');
  await dialog.getByLabel('Formato').selectOption('paper');
  await expect(status).toHaveText('3 telas · 2 páginas de PDF');
  await dialog.getByRole('button',{name:'Próxima página do PDF'}).click();
  await expect(dialog).toContainText('2 / 2');
  const pdf = await downloadPDF(page,dialog,'-Passos-A4.pdf');
  expect(pdf).toMatch(/\/Type \/Pages \/Count 2 /);
  expect(pdf.match(/\/Subtype \/Link\b/g)).toHaveLength(1);
  expect(pdf).toContain('/MediaBox [0 0 595.276 841.89]');
});

test('PDF respects a rehearsed step and clipping, including the current zoom',async ({page}) => {
  await importPages(page,{objects:[
    rect('visible',310),rect('hidden',610,{stIn:[0,1]}),rect('far',8700),
  ]});
  await page.locator('#stepBar .sbstart').click();
  const before = await currentPage(page);
  const step = page.locator('#stepBar .sblab');
  await expect(step).toHaveText('0 / 1');
  const dialog = await openPDF(page);
  await dialog.getByLabel('Páginas',{exact:true}).selectOption('screen');
  await expect(dialog.getByRole('status')).toHaveText('1 tela · 1 página de PDF');
  const pdf = await downloadPDF(page,dialog);
  const {width,height} = page.viewportSize();
  const {s,ox,oy} = before.view;
  expect(sample(pdf,(370*s+ox)/width,(300*s+oy)/height)).toBe('008844');
  expect(sample(pdf,(670*s+ox)/width,(300*s+oy)/height)).not.toBe('008844');
  await expect(step).toHaveText('0 / 1');
  expect(await currentPage(page)).toEqual(before);
});

test('PDF includes a local image from a page never opened and settles a scripted move',async ({page}) => {
  const icon = await readFile('favicon.png');
  const objects = [
    {...rect('move',100), fxDo:[{at:[0,1],k:'mv',boardMove:true,dx:400,dy:0,visualAction:'slide',t:0,d:.4,ease:'linear'}]},
    {id:'pic',t:'img',asset:'badge',x:760,y:160,w:200,h:200},
  ];
  const view = {s:1,ox:0,oy:0};
  const data = {app:'lousa-quimica',v:2,doc:{v:1,cur:0,pages:[
    {id:'cover',name:'Cover',view,objects:[]},
    {id:'detail',name:'Details',view,objects,stops:[[0,0,1000,500]],presentationBg:'#fffafa'},
  ]},assets:{badge:{kind:'image',mime:'image/png',data:'data:image/png;base64,'+icon.toString('base64')}}};
  await page.locator('#openInput').setInputFiles({
    name:'images.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data)),
  });
  await expect.poll(async () => (await currentPage(page)).id).toBe('cover');
  const dialog = await openPDF(page);
  const pdf = await downloadPDF(page,dialog);
  expect(sample(pdf,.16,.6)).toBe('fffafa');
  expect(sample(pdf,.56,.6)).toBe('008844');
  expect(sample(pdf,.86,.52)).not.toBe('fffafa');
  expect((await currentPage(page)).id).toBe('cover');
});

test('PDF protects exercise openings and allows recovery from oversize step sequences',async ({page}) => {
  await importPages(page,{objects:[rect('answer',300,{stIn:[0,1]})],scriptCues:[{at:[0,950]}]});
  const dialog = await openPDF(page);
  const status = dialog.getByRole('status');
  await dialog.getByLabel('Conteúdo').selectOption('start');
  await expect(status).toContainText('O início está vazio');
  await expect(dialog.getByRole('button',{name:'Baixar PDF'})).toBeDisabled();
  await dialog.getByLabel('Conteúdo').selectOption('steps');
  await expect(status).toContainText('grande demais');
  await dialog.getByLabel('Conteúdo').selectOption('summary');
  await expect(status).toHaveText('1 tela · 1 página de PDF');
});

test('closing the PDF preview cancels a download and blank pages have no file',async ({page}) => {
  await importPages(page,{},...Array.from({length:10},(_,i) => ({objects:[rect('copy'+i)]})));
  const downloads = [];
  page.on('download',d => downloads.push(d));
  const dialog = await openPDF(page);
  const scope = dialog.getByLabel('Páginas',{exact:true});
  await scope.selectOption('current');
  await expect(dialog.getByRole('status')).toContainText('Não há conteúdo');
  await expect(dialog.getByRole('button',{name:'Baixar PDF'})).toBeDisabled();
  await scope.selectOption('all');
  await expect(dialog.getByRole('status')).toContainText('10 telas');
  await dialog.getByRole('button',{name:'Baixar PDF'}).click();
  await dialog.getByRole('button',{name:'Cancelar'}).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#board')).toBeVisible();
  expect(downloads).toEqual([]);
});
