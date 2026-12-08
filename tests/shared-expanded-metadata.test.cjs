'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('expanded metadata shares reading scale and stacks at narrow widths', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-expanded-metadata:begin */')[1]?.split('/* atlas-shared-expanded-metadata:end */')[0];
  assert.ok(block);
  assert.match(block, /:is\(#record-dialog \.detail-block \.meta-line,#detail #detail-body > \.metadata\)/);
  for (const declaration of ['font-size:calc(var(--atlas-reading-size) - 1px)','line-height:1.5','overflow-wrap:anywhere','grid-template-columns:minmax(0,2fr) minmax(0,3fr)','max-width:none','@media(max-width:420px)','grid-template-columns:minmax(0,1fr);gap:2px','text-align:start']) assert.ok(block.includes(declaration), declaration);
  assert.doesNotMatch(block, /!important|display\s*:\s*none/);
  assert.ok(read('app.js').includes('class="meta-line"'));
  assert.ok(read('checkpoint.js').includes("'metadata'"));
  assert.equal(read('downloads/Atlas_Demo_Offline.html').split(css).length, 2);
});
