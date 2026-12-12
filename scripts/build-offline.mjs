import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const index = new URL('../index.html', import.meta.url);
const packageFile = new URL('../package.json', import.meta.url);
const { version } = JSON.parse(await readFile(packageFile, 'utf8'));
if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error('Set a valid app version in package.json.');
}
const versionTag = /(<meta name="chemboard-version" content=")[^"]*(">)/;
const sections = [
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

const html = await readFile(index, 'utf8');
const exampleMarker = /(\/\* BEGIN GENERATED EXAMPLE LESSON \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED EXAMPLE LESSON \*\/)/;
if (!exampleMarker.test(html)) throw new Error('Missing example lesson markers in index.html.');
const exampleFile = new URL('../examples/quimica-em-movimento.chemboard', import.meta.url);
const exampleSource = (await readFile(exampleFile, 'utf8')).replace(/\r\n?/g, '\n');
const exampleLiteral = JSON.stringify(exampleSource).replaceAll('<', '\\u003c');
if (!versionTag.test(html)) throw new Error('Missing ChemBoard version tag in index.html.');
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
  current.replace(marker, (_, start, newline, end) => start + newline + content + newline + end), html)
  .replace(versionTag, (_, start, end) => start + version + end);
if (process.argv.includes('--check')) {
  if (built !== html) {
    console.error('The embedded modules, example lesson or app version are stale. Run npm run build.');
    process.exitCode = 1;
  }
} else if (built !== html) {
  await writeFile(index, built);
}
