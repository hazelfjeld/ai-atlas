'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('editorial collection cards share a trailing action layout without changing print', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-collection-card-footer:begin */')[1]?.split('/* atlas-shared-collection-card-footer:end */')[0];
  assert.ok(block);
  assert.match(block, /@media screen\s*\{/);
  for (const selector of ['.app-shell .story-body', '.tech-shell #tech-results > .tech-card', '.playbook-shell #playbook-results > .playbook', '.shell:has(> .site-chrome.research-site-chrome) #results > .card']) {
    assert.equal(block.split(selector).length - 1, selector.includes('tech-card') ? 3 : 2);
  }
  assert.match(block, /display:flex;\s*flex-direction:column/);
  assert.match(block, /> :is\(\.story-footer,\.card-actions,\.card-bottom\)\{\s*margin-block-start:auto/);
  assert.match(block, /\.tech-card > details\{margin-block-end:13px\}/);
  assert.doesNotMatch(block, /\border\s*:|display:none|!important/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('native action rows remain after the real evidence and summary content', () => {
  const tech = read('technologies.js');
  const pb = read('playbooks.js');
  const research = read('checkpoint.js');
  assert.match(tech, /details\.append\(raw\); a\.append\(details\);[\s\S]*?actions\.append\(toggle,safeLink\(r\.source_url,'Original documentation ↗'\)\); a\.append\(actions\)/);
  assert.match(pb, /'story-footer playbook-disclosure'\);\s*actions\.append\(details\); article\.append\(actions\)/);
  assert.match(research, /'card-bottom'\)/);
  assert.match(read('brand.css'), /\.story-body\{[^}]*display:flex;flex-direction:column/);
});
