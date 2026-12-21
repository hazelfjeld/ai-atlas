'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('workspace catalog results use the same available-width grid as native collections and Discover', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-collection-grid:begin */')[1]?.split('/* atlas-shared-collection-grid:end */')[0];
  assert.ok(block);
  assert.match(block, /:is\(\.app-shell \.discovery-grid,\s*\.app-shell #collection\.grid,\s*\.tech-shell #tech-results,\s*\.playbook-shell #playbook-results,/);
  assert.match(block, /grid-template-columns:repeat\(auto-fill,minmax\(min\(100%,300px\),1fr\)\)/);
  assert.doesNotMatch(block, /!important|\border\s*:/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
