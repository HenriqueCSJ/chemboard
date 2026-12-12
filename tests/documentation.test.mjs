import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const files = ['README.md','connectors/README.md', ...readdirSync(new URL('docs/',root))
  .filter(name => name.endsWith('.md')).map(name => 'docs/' + name)];

// Check the inline Markdown and HTML links used in both language editions.
// Exclude fenced code so script examples cannot introduce spurious links.
test('local guide links, images and heading anchors resolve', () => {
  const docs = new Map(files.map(name => [new URL(name,root).href,
    readFileSync(new URL(name,root),'utf8').replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm,'')]));
  const headings = new Map();
  for (const [url, text] of docs) {
    headings.set(url, new Set([...text.matchAll(/^#{1,6} +(.+)$/gm)].map(([,title]) =>
      title.trim().toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replaceAll(' ','-'))));
  }
  const errors = [];
  for (const [url, text] of docs) {
    for (const [,href] of text.matchAll(/(?:\]\(|(?:href|src|srcset)=")([^\s)"]+)/g)) {
      if (/^[a-z]+:/i.test(href)) continue;
      const target = new URL(href,url);
      const anchor = decodeURIComponent(target.hash.slice(1));
      target.hash = '';
      if (!existsSync(target) || (anchor && !headings.get(target.href)?.has(anchor))) {
        errors.push(url.slice(root.href.length) + ' → ' + href);
      }
    }
  }
  assert.deepEqual(errors,[]);
});
