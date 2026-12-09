'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('Discover and native collections use one available-width grid on screen only', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-collection-grid:begin */')[1]?.split('/* atlas-shared-collection-grid:end */')[0];
  assert.ok(block);
  assert.match(block, /@media screen\s*\{/);
  for (const selector of ['.app-shell .discovery-grid', '.tech-shell #tech-results', '.playbook-shell #playbook-results', '.shell:has(> .site-chrome.research-site-chrome) #results']) assert.ok(block.includes(selector));
  assert.match(block, /grid-template-columns:repeat\(auto-fill,minmax\(min\(100%,300px\),1fr\)\)/);
  assert.match(block, /gap:16px/);
  assert.doesNotMatch(block, /\border\s*:|!important/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('collection grids keep real result containers, empty-state span and print behavior', () => {
  for (const [file, selector] of [['index.html','class="discovery-grid"'],['technologies.html','id="tech-results"'],['playbooks.html','id="playbook-results"'],['research.html','id="results"']]) assert.ok(read(file).includes(selector));
  const css = read('site-chrome.css');
  const emptyBlock = css.split('/* atlas-shared-empty-state:begin */')[1]?.split('/* atlas-shared-empty-state:end */')[0];
  assert.ok(emptyBlock);
  assert.match(emptyBlock, /body:has\(\.site-chrome\) :is\(#tech-results,#results,#playbook-results\) > \.empty,\s*body:has\(\.site-chrome\) #edition-content > \.collection-empty\{\s*grid-column:1\/-1;/);
  assert.doesNotMatch(emptyBlock, /display:\s*none|visibility:\s*hidden/);
  assert.match(read('technologies.html'), /@media print\{[^\n]*\.tech-grid\{display:block\}/);
});
