import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const index = new URL('../index.html', import.meta.url);
const source = new URL('../src/board-file.mjs', import.meta.url);
const marker = /(\/\* BEGIN GENERATED BOARD FILE CODEC \*\/)(\r?\n)[\s\S]*?(\/\* END GENERATED BOARD FILE CODEC \*\/)/;
const html = await readFile(index, 'utf8');
if (!marker.test(html)) throw new Error('Missing board file codec markers in index.html.');

const { outputFiles: [output] } = await build({
  entryPoints: [fileURLToPath(source)],
  bundle: true,
  format: 'iife',
  globalName: 'BoardFileCodec',
  minify: true,
  platform: 'browser',
  write: false
});

const built = html.replace(marker, (_, start, newline, end) =>
  start + newline + output.text.trimEnd() + newline + end);
if (process.argv.includes('--check')) {
  if (built !== html) {
    console.error('The embedded board file codec is stale. Run npm run build.');
    process.exitCode = 1;
  }
} else if (built !== html) {
  await writeFile(index, built);
}
