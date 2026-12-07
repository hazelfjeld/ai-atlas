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
    ':where(#detail) .detail-block',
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

test('Research and workspace dialog evidence surfaces use theme tokens and preserve caveats', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-dialog-evidence-surfaces:begin */')[1]?.split('/* atlas-shared-dialog-evidence-surfaces:end */')[0];
  assert.ok(block);
  assert.ok(block.includes(':is(#record-dialog,#detail) .detail-block:not(.highlight,.caution,.caveat)'));
  assert.ok(block.includes('background:var(--bg)'));
  assert.ok(block.includes(':is(#record-dialog,#detail) .detail-block:is(.caution,.caveat)'));
  assert.ok(block.includes('background:var(--atlas-caution-surface)'));
  assert.ok(block.includes(':root{--atlas-caution-surface:#fcf0e3}'));
  assert.ok(block.includes(':root[data-theme="dark"]{--atlas-caution-surface:#3a3126}'));
  assert.match(block, /@media\(prefers-color-scheme:dark\)\{\s*:root:not\(\[data-theme\]\)\{--atlas-caution-surface:#3a3126\}/);
  assert.ok(block.includes('#detail .detail-block.caveat{border-inline-start:3px solid var(--orange)}'));
  assert.doesNotMatch(block, /!important|display\s*:\s*none/);
  assert.equal(read('downloads/Atlas_Demo_Offline.html').split(css).length, 2);
});
