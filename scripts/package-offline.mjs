import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { appVersion, checkTag, checkUpgrade, writeArtifact } from './app-version.mjs';

const root = new URL('../', import.meta.url);
const readJSON = async file => JSON.parse(await readFile(new URL(file, root), 'utf8'));
const version = appVersion(await readJSON('package.json'), await readJSON('package-lock.json'));
const git = (...args) => execFileSync('git', args, {cwd: root, encoding:'utf8'}).trim();

// A PR into main and a direct main push must both advance the app version
// when the distributed HTML changes. Other branches can iterate freely.
const base = process.env.CHEMBOARD_BASE;
if (base && !/^0+$/.test(base)) {
  if (!/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected a base commit ID.');
  const previous = JSON.parse(git('show', base + ':package.json')).version;
  const changed = git('diff', '--name-only', base, '--', 'index.html') !== '';
  checkUpgrade(previous, version, changed);
}
if (process.env.GITHUB_REF_TYPE === 'tag') checkTag(process.env.GITHUB_REF_NAME, version);

// Git checks out the same HTML as CRLF on Windows and LF on Linux.
// Keep the numbered file identical to what Pages serves from Git.
const html = (await readFile(new URL('index.html', root), 'utf8')).replaceAll('\r\n', '\n');
const filename = `dist/ChemBoard-v${version}.html`;
await mkdir(new URL('dist/', root), {recursive:true});
await writeArtifact(new URL(filename, root), html);
console.log(filename);
