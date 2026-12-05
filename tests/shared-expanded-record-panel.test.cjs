'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('expanded native records and workspace dialogs share one responsive panel rule', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-expanded-record-panel:begin */')[1]?.split('/* atlas-shared-expanded-record-panel:end */')[0];
  assert.ok(block);
  const rules = [...block.matchAll(/:is\(([^{}]+)\)\s*\{([^{}]+)\}/g)];
  assert.equal(rules.length, 2);
  const [geometry, native] = rules;
  for (const selector of [
    ':where(#record-dialog) .detail-block',
    '.tech-shell .tech-card > details > dl',
    '.playbook-shell .playbook .playbook-disclosure details > section',
  ]) assert.ok(geometry[1].includes(selector), selector);
  for (const declaration of ['box-sizing:border-box','min-width:0','padding:clamp(12px,3vw,18px)','border:1px solid var(--line)','border-radius:9px','overflow-wrap:anywhere']) {
    assert.ok(geometry[2].includes(declaration), declaration);
  }
  assert.doesNotMatch(geometry[2], /background\s*:/, 'dialog caution and highlight fills must survive');
  assert.doesNotMatch(native[1], /record-dialog/);
  assert.ok(native[2].includes('background:var(--bg)'));
  assert.ok(native[2].includes('margin-block:var(--atlas-reading-gap) 0'));
  assert.doesNotMatch(block, /!important|display\s*:\s*none/);
  assert.equal(read('downloads/Atlas_Demo_Offline.html').split(css).length, 2, 'offline embeds the exact shared stylesheet once');
});
