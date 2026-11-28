'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');

test('editorial canvases use the Discover page token rather than a card or a private palette', () => {
  assert.match(read('app.css'), /body\{margin:0;background:var\(--bg\)/);
  for (const name of ['catalog-review.html','demo.html','whats-new.html']) {
    const html = read(name);
    assert.match(html, /body\{margin:0;background:var\(--bg\);color:var\(--ink\)/, name);
    assert.ok(html.includes('href="brand.css"') && html.includes('href="site-chrome.css"'), name);
  }
  const review = read('catalog-review.html');
  assert.doesNotMatch(review, /@media\(prefers-color-scheme:dark\)\{\s*:root\{/);
  const demo = read('demo.html');
  assert.doesNotMatch(demo, /--demo-(?:page|card|note)/);
  assert.match(demo, /article\{background:var\(--surface\)/);
});
