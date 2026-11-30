'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
test('empty results span the shared responsive reading panel in both site frames', () => {
  const css = read('site-chrome.css');
  const rule = css.split('/* atlas-shared-empty-state:begin */')[1].split('/* atlas-shared-empty-state:end */')[0];
  assert.match(rule, /\.app-shell \.empty,\s*body:has\(\.site-chrome\) :is\(#tech-results,#results,#playbook-results\) > \.empty\{[\s\S]*?grid-column:1\/-1;[\s\S]*?width:100%;[\s\S]*?background:var\(--atlas-control-surface\);[\s\S]*?border:1px dashed var\(--atlas-control-line\);[\s\S]*?border-radius:12px;/);
  assert.doesNotMatch(rule, /display:\s*none|visibility:|position:\s*absolute/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('only empty results adopt the panel; real result and reset handlers remain', () => {
  assert.match(read('app.js'), /function empty\(title,body,action=''\)\{return `<div class="empty">/);
  assert.match(read('technologies.js'), /if \(!matches.length\) \$\('tech-results'\)\.append\(el\('p','No matching technologies\. Try broader terms or reset the filters\.','empty'\)\)/);
  assert.match(read('checkpoint.js'), /if \(!current.length\) \$\('results'\)\.append\(element\('p', 'No matches\. Try a broader search or reset the filters\.', 'empty'\)\)/);
  assert.match(read('playbooks.js'), /if \(!matching.length\) \$\('playbook-results'\)\.append\(el\('p', 'No matches\. Clear filters or try another phrase\.', 'empty'\)\)/);
  assert.match(read('technologies.js'), /\$\('tech-reset'\)\.onclick=/);
  assert.match(read('checkpoint.js'), /\$\('reset'\)\.onclick =/);
  assert.match(read('playbooks.js'), /\$\('reset'\)\.onclick =/);
});
