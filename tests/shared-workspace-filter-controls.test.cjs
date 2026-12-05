'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('interactive and standalone filter fields share one native control rule', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-filter-controls:begin */')[1]
    .split('/* atlas-filter-controls:end */')[0];
  const app = '.app-shell .toolbar :is(.query-row input[type="search"],.filter-row select)';
  const native = 'body:has(.site-chrome) :is(.tech-controls,.playbook-tools,.controls,.filters,.search-controls) :is(input[type="search"],select)';
  const shared = app + ',\n' + native + '{';
  const desktop = block.split(shared)[1].split('}')[0];
  assert.match(desktop, /min-height:42px/);
  assert.match(desktop, /border-radius:7px/);
  assert.match(desktop, /font:500 13px\/1\.4/);
  assert.match(desktop, /background:var\(--atlas-control-surface\)/);
  assert.match(block, /\.app-shell \.toolbar \.query-row input\[type="search"\],\s*body:has\(\.site-chrome\).*input\[type="search"\]\{\s*min-height:48px;\s*font-size:15px;/);
  const mobile = block.split('@media (max-width:650px)')[1];
  assert.ok(mobile.includes(app + ',\n  ' + native + '{'));
  assert.match(mobile, /min-height:44px;\s*font-size:16px/);
  assert.ok(block.includes(app + ':focus-visible,\n' + native + ':focus-visible{'));
  assert.ok(read('app.js').includes('class="filter-row"'));
  assert.ok(read('app.js').includes('id="local-query" type="search"'));
  for (const [file,id] of [['whats-new.html','edition-search'],['technologies.html','tech-search'],['playbooks.html','search'],['research.html','query']]) {
    assert.ok(read(file).includes('id="'+id+'" type="search"'), file);
  }
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});

test('embedded Games uses the same search and select styles as native collections', () => {
  const block=read('site-chrome.css').split('/* atlas-filter-controls:begin */')[1].split('/* atlas-filter-controls:end */')[0];
  const scope='.app-shell .atlas-games #setup > .filters';
  for (const suffix of [' label',' :is(input[type="search"],select)',' input[type="search"]',' input[type="search"]::placeholder',' :is(input[type="search"],select):focus-visible']) {
    assert.ok(block.includes(scope+suffix+','),suffix);
  }
  assert.ok(block.split('@media (max-width:650px)')[1].includes(scope+' :is(input[type="search"],select),'));
});
