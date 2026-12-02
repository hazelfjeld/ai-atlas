'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('Daily edition cards reuse the existing editorial surface and responsive inset', () => {
  const css = read('site-chrome.css');
  const surface = css.split('/* Shared editorial card surfaces across existing page families.')[1]
    ?.split('/* atlas-card-interactions:begin */')[0];
  assert.ok(surface);
  assert.match(surface, /\.panel,\s*:where\(#edition-content\) \.item\)\{[\s\S]*?background:var\(--atlas-card-surface\);\s*border:1px solid var\(--atlas-card-line\);\s*border-radius:11px;/);
  const inset = css.split('/* atlas-shared-editorial-card-inset:begin */')[1]
    ?.split('/* atlas-shared-editorial-card-inset:end */')[0];
  assert.ok(inset);
  assert.match(inset, /\.cards > \.card,\s*:where\(#edition-content\) \.item\)\{\s*padding-inline:var\(--atlas-editorial-card-inset\);/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
  assert.match(read('whats-new.js'), /element\('article',undefined,'item'\)/);
  assert.match(read('whats-new.html'), /href="site-chrome.css"/);
});

test('Daily edition cards reuse the shared pointer and descendant-focus border', () => {
  const css = read('site-chrome.css');
  const interaction = css.split('/* atlas-card-interactions:begin */')[1]
    ?.split('/* atlas-card-interactions:end */')[0];
  assert.ok(interaction);
  assert.match(interaction, /\.cards > \.card,\s*:where\(#edition-content\) \.item\):is\(:hover,:focus-within\)\{\s*border-color:var\(--atlas-card-interactive-line\);\s*\}/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
