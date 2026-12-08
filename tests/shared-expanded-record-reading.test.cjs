'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('expanded native and workspace records share narrative typography and foreground', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-expanded-record-reading:begin */')[1]?.split('/* atlas-shared-expanded-record-reading:end */')[0];
  assert.ok(block);
  for (const selector of [
    ':where(#record-dialog) .detail-block > h3',
    ':where(#detail) .detail-block > h3',
    '.tech-shell .tech-card > details > dl > dt',
    '.playbook-shell .playbook .playbook-disclosure details > section > h3',
    ':where(#record-dialog) .detail-block > p:not([class])',
    ':where(#detail) .detail-block > p:not([class])',
    '.tech-shell .tech-card > details > dl > dd',
    '.playbook-shell .playbook .playbook-disclosure details > section > p',
  ]) assert.ok(block.includes(selector), selector);
  assert.ok(block.includes('font-size:var(--atlas-reading-size)'));
  assert.ok(block.includes('line-height:var(--atlas-reading-leading)'));
  assert.ok(block.includes('color:var(--ink)'));
  const headingRule = block.slice(0, block.indexOf('}'));
  assert.ok(css.includes("--atlas-reading-heading-family:Georgia,'Times New Roman',serif"));
  assert.ok(headingRule.includes('font:400 18px/1.25 var(--atlas-reading-heading-family)'));
  assert.ok(headingRule.includes('text-transform:none'));
  assert.ok(headingRule.includes('color:var(--ink)'));
  assert.ok(headingRule.includes('overflow-wrap:anywhere'));
  assert.ok(block.includes('dt:not(:first-child){margin-block-start:var(--atlas-reading-gap)}'));
  assert.ok(block.includes('max-width:var(--atlas-reading-measure)'));
  assert.doesNotMatch(block, /!important|display\s*:\s*none|list-style\s*:\s*none/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});

test('shared record reading styles target existing semantic renderers', () => {
  const tech = read('technologies.js'), playbook = read('playbooks.js'), app = read('app.js');
  assert.ok(tech.includes("dl.append(el('dt',key),el('dd',"));
  assert.ok(tech.includes('details.append(dl)'));
  assert.ok(playbook.includes("s.append(el('h3', label), el('p', content))"));
  assert.ok(playbook.includes("'story-footer playbook-disclosure'"));
  assert.ok(app.includes('class="detail-block ${cls}"'));
  assert.ok(read('index.html').includes('id="record-dialog"'));
  assert.ok(read('research.html').includes('<dialog id="detail" aria-labelledby="detail-title">'));
  assert.ok(read('checkpoint.js').includes("b.append(element('h3', title), element('p', text))"));
});
