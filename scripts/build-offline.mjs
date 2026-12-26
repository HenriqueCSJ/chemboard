import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { appVersion, checkNotes, stampVersion } from './app-version.mjs';

const root = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');
const version = appVersion(JSON.parse(await read('package.json')), JSON.parse(await read('package-lock.json')));
const check = process.argv.includes('--check');
if (check) checkNotes(await read('CHANGELOG.md'), version);

const versionedDocs = ['README.md', 'docs/README.pt-BR.md', 'docs/scenes.md', 'docs/roteiros.pt-BR.md', 'connectors/README.md'];
const sections = [
  {
    name: 'PDF export',
    source: new URL('../src/pdf-export.mjs', import.meta.url),
    globalName: 'BoardPDF',
    marker: /(\/\* BEGIN GENERATED PDF EXPORT \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED PDF EXPORT \*\/)/,
  },
  {
    name: 'classroom clicker',
    source: new URL('../src/clicker.mjs', import.meta.url),
    globalName: 'Clicker',
    marker: /(\/\* BEGIN GENERATED CLICKER \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED CLICKER \*\/)/,
  },
  {
    name: 'board file codec',
    source: new URL('../src/board-file.mjs', import.meta.url),
    globalName: 'BoardFileCodec',
    marker: /(\/\* BEGIN GENERATED BOARD FILE CODEC \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED BOARD FILE CODEC \*\/)/,
  },
  {
    name: 'reaction balance solver',
    source: new URL('../src/reaction-balance.mjs', import.meta.url),
    globalName: 'ReactionBalanceSolver',
    marker: /(\/\* BEGIN GENERATED REACTION BALANCE \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED REACTION BALANCE \*\/)/,
  },
  {
    name: 'calculator tools',
    source: new URL('../src/calculator-tools.mjs', import.meta.url),
    globalName: 'CalculatorTools',
    marker: /(\/\* BEGIN GENERATED CALCULATOR TOOLS \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED CALCULATOR TOOLS \*\/)/,
  },
  {
    name: 'intermolecular model',
    source: new URL('../src/intermolecular.mjs', import.meta.url),
    globalName: 'IntermolecularModel',
    marker: /(\/\* BEGIN GENERATED INTERMOLECULAR MODEL \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED INTERMOLECULAR MODEL \*\/)/,
  },
];

const html = await read('index.html');
const exampleMarker = /(\/\* BEGIN GENERATED EXAMPLE LESSON \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED EXAMPLE LESSON \*\/)/;
if (!exampleMarker.test(html)) throw new Error('Missing example lesson markers in index.html.');
const exampleFile = new URL('../examples/quimica-em-movimento.chemboard', import.meta.url);
const exampleSource = (await readFile(exampleFile, 'utf8')).replace(/\r\n?/g, '\n');
const exampleLiteral = JSON.stringify(exampleSource).replaceAll('<', '\\u003c');
const bundles = await Promise.all(sections.map(async ({ name, source, globalName, marker }) => {
  if (!marker.test(html)) throw new Error('Missing ' + name + ' markers in index.html.');
  const { outputFiles: [output] } = await build({
    entryPoints: [fileURLToPath(source)],
    bundle: true,
    format: 'iife',
    globalName,
    minify: true,
    platform: 'browser',
    write: false,
  });
  return { marker, content: output.text.trimEnd() };
}));

bundles.push({ marker: exampleMarker, content: 'const EXAMPLE_LESSON = ' + exampleLiteral + ';' });

const built = bundles.reduce((current, { marker, content }) =>
  current.replace(marker, (_, start, newline, end) => start + newline + content + newline + end), html);

const updates = new Map();
for (const file of ['index.html', ...versionedDocs]) {
  const original = file === 'index.html' ? html : await read(file);
  const stamped = stampVersion(file, file === 'index.html' ? built : original, version);
  if (stamped !== original) updates.set(file, stamped);
}
if (check && updates.size) {
  throw new Error(`Stale generated content in ${[...updates.keys()].join(', ')}. Run npm run build.`);
}
for (const [file, content] of updates) await writeFile(new URL(file, root), content);
