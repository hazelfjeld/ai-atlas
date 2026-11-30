'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
test('collection result rows share metadata rhythm and filter action styling', () => {
  const css = read('site-chrome.css');
  const row = css.split('/* atlas-shared-result-row:begin */')[1].split('/* atlas-shared-result-row:end */')[0];
  assert.match(row, /\.app-shell \.result-bar,\s*body:has\(\.site-chrome\) :is\(\.tech-actions,\.results-bar,\.playbook-status\)\{\s*margin:18px 0 14px;\s*color:var\(--atlas-control-muted\);\s*font:500 13px\/1\.5/);
  assert.match(row, /flex:1 1 12rem;\s*min-width:0;\s*font:inherit;/);
  assert.match(row, /\.app-shell \.result-actions,\s*body:has\(\.site-chrome\) \.tech-actions > div\{\s*display:flex;\s*flex-wrap:wrap;/);
  assert.doesNotMatch(row, /display:\s*none|visibility:|position:\s*absolute/);
  const controls = css.split('/* atlas-filter-controls:begin */')[1].split('/* atlas-filter-controls:end */')[0];
  for (const state of ['', ':hover:not(:disabled)', ':focus-visible']) {
    assert.ok(controls.includes('.app-shell .result-actions > button' + state + ',\nbody:has(.site-chrome) :is(.tech-actions > div > button,.results-bar > button)' + state + ',\n.app-shell .toolbar .query-row > button[data-action="reset"]' + state), state);
  }
  assert.match(controls, /@media \(max-width:650px\)[\s\S]*?\.app-shell \.result-actions > button,[\s\S]*?min-height:44px/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('result counts and export controls retain live native hooks', () => {
  assert.match(read('app.js'), /id="result-count" aria-live="polite"/);
  assert.match(read('app.js'), /data-action="export-results"/);
  assert.match(read('technologies.html'), /id="tech-status" class="tech-status" role="status" aria-live="polite"/);
  assert.match(read('technologies.html'), /id="tech-export" type="button" disabled/);
  assert.match(read('research.html'), /id="result-count" aria-live="polite"/);
  assert.match(read('research.html'), /id="export" type="button"/);
  assert.match(read('playbooks.html'), /id="status" class="playbook-status" role="status" aria-live="polite"/);
  assert.match(read('playbooks.html'), /id="export" type="button" disabled/);
});
