'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('Technology, Playbooks and Research share Discover card action typography and keyboard focus', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-card-action-row:begin */')[1]?.split('/* atlas-shared-card-action-row:end */')[0];
  assert.ok(block);
  assert.match(block, /> a,\s*:is\(\.playbook-shell \.playbook \.playbook-disclosure summary,\s*\.tech-shell \.tech-card details > summary,\s*:where\(#detail #detail-body\) > details > summary\)\{\s*font-size:14px;\s*line-height:1\.5;\s*font-weight:600;/);
  assert.match(block, /:is\(\.playbook-shell \.playbook \.playbook-disclosure summary,\s*\.tech-shell \.tech-card details > summary,\s*:where\(#detail #detail-body\) > details > summary\):focus-visible\{\s*outline:3px solid var\(--orange,#b77833\);\s*outline-offset:3px;/);
  assert.match(block, /:is\(\.playbook-shell \.playbook \.playbook-disclosure summary,\s*\.tech-shell \.tech-card details > summary,\s*:where\(#detail #detail-body\) > details > summary\)\{\s*display:list-item;\s*box-sizing:border-box;\s*min-height:44px;\s*padding-block:11px;\s*cursor:pointer;/);
  assert.doesNotMatch(block, /list-style\s*:\s*none|display\s*:\s*none|!important/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('native disclosures retain real labels, nested source inspection and deep-link behavior', () => {
  const tech = read('technologies.js'), playbooks = read('playbooks.js');
  assert.ok(tech.includes("details.append(el('summary','Explore use cases, risks & references'))"));
  assert.ok(tech.includes("raw.append(el('summary','Inspect all original source fields')"));
  assert.ok(tech.includes('if(details) details.open = true'));
  assert.ok(playbooks.includes("el('summary', 'Read steps, checks and tradeoffs')"));
  assert.ok(playbooks.includes('if (details) details.open = true'));
});
