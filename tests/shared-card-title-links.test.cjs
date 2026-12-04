'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('Discover and native catalog headlines share ink, hover and keyboard focus', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-card-title-links:begin */')[1]?.split('/* atlas-shared-card-title-links:end */')[0];
  assert.ok(block);
  const group = ':is(.story-body > h3 > a,\n    #playbook-results .playbook > h2 > a,\n    #tech-results .tech-card > h2 > a)';
  assert.ok(block.includes(group + '{\n  color:var(--ink);\n  text-decoration:none;'));
  assert.ok(block.includes(group + ':hover{\n  text-decoration:underline;'));
  assert.ok(block.includes(group + ':focus-visible{\n  text-decoration:underline;\n  outline:3px solid var(--orange,#b77833);'));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('headline links retain their native record routes', () => {
  assert.ok(read('playbooks.html').includes('id="playbook-results"'));
  assert.ok(read('technologies.html').includes('id="tech-results"'));
  assert.ok(read('playbooks.js').includes("anchor.href = '#' + record.id"));
  assert.ok(read('technologies.js').includes("route.href = '#' + r.id"));
});
