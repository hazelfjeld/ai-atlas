'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('both comparison surfaces expose named scroll regions and scoped table headers', () => {
  const workspace = read('app.js').split('\n').find(line => line.startsWith('function comparePage()'));
  assert.ok(workspace);
  assert.ok(workspace.includes('class="compare-table-wrap" tabindex="0" role="region" aria-label="Technology comparison table"'));
  assert.ok(workspace.includes('<th scope="col">Decision dimension</th>'));
  assert.ok(workspace.includes('<th scope="col"><h3>'));
  assert.ok(workspace.includes('<th scope="row">${label}</th>'));
  const native = read('technologies.js').split('function compare() {')[1].split('function download()')[0];
  assert.ok(native.includes("criterion.scope='col'"));
  assert.ok(native.includes("header.scope='col'"));
  assert.ok(native.includes("header.scope='row'"));
  assert.ok(read('technologies.html').includes('class="compare-scroll" tabindex="0" role="region" aria-label="Technology comparison table"'));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(workspace));
});

test('both surfaces share readable table typography and a visible focus outline', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-comparison-reading:begin */')[1]?.split('/* atlas-shared-comparison-reading:end */')[0];
  assert.ok(block);
  assert.ok(block.includes(':is(.compare-table-wrap,.compare-scroll):focus-visible'));
  assert.ok(block.includes('outline:3px solid'));
  assert.ok(block.includes('font-size:14px;line-height:1.5;overflow-wrap:anywhere'));
  assert.ok(block.includes('font-size:13px;font-weight:700;color:var(--ink)'));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
