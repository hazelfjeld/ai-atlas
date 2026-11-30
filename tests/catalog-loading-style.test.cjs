'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('pending verification reuses recovery panel without replacing settled results or script-free previews', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-catalog-recovery:begin */')[1].split('/* atlas-shared-catalog-recovery:end */')[0];
  const selectors = block.split('{')[0];
  assert.ok(selectors.includes('html.atlas-enhanced #main:has(> #page:empty) > #catalog-loading'));
  assert.ok(selectors.includes('html.atlas-enhanced body:has(.site-chrome):has(#export:disabled) :is(#loading-status,#status.playbook-status):not(:has(> button))'));
  assert.ok(selectors.includes('html.atlas-enhanced body:has(.site-chrome):has(#tech-export:disabled) #tech-status:not(:has(> button))'));
  for (const rule of ['min-height:0','width:100%','border-radius:12px','background:var(--atlas-control-surface)']) assert.ok(block.split('}')[0].includes(rule));
  assert.ok(css.includes(':root:not(.atlas-enhanced) .site-js-only{display:none!important}'));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('all native pending statuses start with disabled export and retain their live status semantics', () => {
  for (const [page, id, exportId] of [['research.html','loading-status','export'], ['technologies.html','tech-status','tech-export'], ['playbooks.html','status','export']]) {
    const html = read(page);
    assert.match(html, new RegExp('<(?:div|p|span)[^>]*id="'+id+'"[^>]*role="status"'));
    assert.match(html, new RegExp('<button[^>]*id="'+exportId+'"[^>]*disabled[^>]*>'));
  }
});
