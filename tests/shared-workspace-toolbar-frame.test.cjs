'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
test('collection toolbars use one frame with responsive inset and preserve native grids', () => {
  const css = read('site-chrome.css');
  const frame = css.split('/* atlas-filter-frame:begin */')[1].split('/* atlas-filter-frame:end */')[0];
  const shared = '.app-shell .toolbar,\nbody:has(.site-chrome) :is(.tech-controls,.playbook-tools,#collection > .controls){';
  const base = frame.split(shared)[1].split('}')[0];
  assert.match(base, /padding:17px/);
  assert.match(base, /border:1px solid var\(--atlas-control-line\)/);
  assert.match(base, /border-radius:11px/);
  assert.match(base, /background:var\(--atlas-control-surface\)/);
  assert.match(frame, /@media \(max-width:650px\)\{\s*\.app-shell \.toolbar,\s*body:has\(\.site-chrome\) :is\(\.tech-controls,\.playbook-tools,#collection > \.controls\)\{padding:13px\}/);
  assert.doesNotMatch(frame, /display\s*:|grid-template|flex-wrap|\.search-controls|\.edition-filter-disclosure/);
  assert.match(read('app.js'), /class="toolbar" aria-label="Search and filters"/);
  assert.match(read('technologies.html'), /class="tech-controls"/);
  assert.match(read('playbooks.html'), /class="playbook-tools"/);
  assert.match(read('research.html'), /<section id="collection"[^>]*>\s*<div class="controls"/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});

test('collection reset shares native button styling without changing primary search', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-filter-controls:begin */')[1].split('/* atlas-filter-controls:end */')[0];
  const app = '.app-shell .toolbar .query-row > button[data-action="reset"]';
  const native = 'body:has(.site-chrome) :is(.tech-controls,.playbook-tools,.controls,.search-controls) > button';
  for (const state of ['', ':hover:not(:disabled)', ':focus-visible']) {
    assert.ok(block.includes(app + state + ',\n' + native + state + '{'), state);
  }
  const mobile = block.split('@media (max-width:650px)')[1];
  assert.ok(mobile.includes(app + ',\n  ' + native + '{'));
  assert.match(mobile, /min-height:44px;\s*font-size:16px/);
  assert.match(read('app.js'), /class="btn primary" data-action="all-search"/);
  assert.doesNotMatch(block, /data-action="all-search"/);
});
