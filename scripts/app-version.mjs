import { readFile, writeFile } from 'node:fs/promises';
import semver from 'semver';

export function appVersion(pkg, lock) {
  const {version} = pkg;
  // Reject npm's optional "v" prefix here. It belongs on Git tags only.
  if (!version || semver.valid(version) !== version) {
    throw new Error('Set a canonical SemVer version in package.json, e.g. 0.2.0-rc.1 or 0.2.0.');
  }
  if (lock.version !== version || lock.packages?.['']?.version !== version) {
    throw new Error('App version differs from package-lock.json. Use npm version with --no-git-tag-version.');
  }
  return version;
}

export function stampVersion(file, text, version) {
  const marker = file === 'index.html'
    ? /(<meta name="chemboard-version" content=")[^"]*(">)/g
    : /(\[v)[^\]\r\n]+(\]\((?:\.\.\/)?CHANGELOG\.md\))/g;
  if (text.match(marker)?.length !== 1) {
    throw new Error(`Expected one app version marker in ${file}.`);
  }
  return text.replace(marker, (_, start, end) => start + version + end);
}

export function checkNotes(text, version) {
  const entry = text.split(/^## /m)[1] || '';
  const [header, ...body] = entry.split(/\r?\n/);
  const date = header.match(/ - (\d{4}-\d{2}-\d{2})$/)?.[1];
  if (!date || header !== version + ' - ' + date || !body.join('').trim()) {
    throw new Error(`Start CHANGELOG.md with a dated entry for ${version} (## ${version} - YYYY-MM-DD).`);
  }
}

export function checkUpgrade(previous, current, changed) {
  if (semver.lt(current, previous) || (changed && !semver.gt(current, previous))) {
    throw new Error(`Version ${current} cannot replace ${previous}. Increase the version when index.html changes on main.`);
  }
}

export function checkTag(tag, version) {
  if (tag !== 'v' + version) {
    throw new Error(`Tag ${tag} does not match the app. Expected v${version}.`);
  }
}

export async function writeArtifact(file, html) {
  try {
    await writeFile(file, html, {flag: 'wx'});
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    if (await readFile(file, 'utf8') !== html) {
      throw new Error('This version already has a different HTML file. Choose a new version before packaging.');
    }
  }
}
