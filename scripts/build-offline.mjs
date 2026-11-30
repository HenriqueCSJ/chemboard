import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const index = new URL('../index.html', import.meta.url);
const sections = [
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

const built = bundles.reduce((current, { marker, content }) =>
  current.replace(marker, (_, start, newline, end) => start + newline + content + newline + end), html);
if (process.argv.includes('--check')) {
  if (built !== html) {
    console.error('The embedded modules are stale. Run npm run build.');
    process.exitCode = 1;
  }
} else if (built !== html) {
  await writeFile(index, built);
}
