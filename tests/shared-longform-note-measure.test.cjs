'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('standalone editorial and reference notices use the shared reading measure', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-longform-reading-measure:begin */')[1]
    ?.split('/* atlas-longform-reading-measure:end */')[0];
  assert.ok(block);
  assert.ok(block.includes('max-width:70ch;'));
  assert.match(block, /:is\(\.term-shell > \.notice,\s*\.review-shell > header > \.review-callout,\s*\.shell:has\(> \.site-chrome\.nav\) > main > \.notice,\s*\.shell:has\(> \.site-chrome\.research-site-chrome\) > main > \.notice,\s*\.tech-shell > main > \.tech-warning,\s*\.playbook-shell > main > \.playbook-note,\s*body:has\(> \.site-chrome\.demo-site-chrome\) > main > \.site-info-callout\)\{\s*box-sizing:border-box;\s*max-width:calc\(70ch \+ 45px\);\s*\}/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
  for (const file of ['terms/MLD-0470-goodhart-s-law.html', 'technology/TECH-0303-tohoku-aisin-16-nm-stt-mram-edge-ai-soc.html', 'catalog-review.html']) {
    assert.match(read(file), /<p class="notice">/);
  }
  assert.match(read('hardware-review.html'), /<p class="review-callout">/);
  assert.match(read('demo.html'), /<section class="note site-info-callout"/);
  assert.match(read('research.html'), /<div class="notice">/);
  assert.match(read('technologies.html'), /<p class="tech-warning">/);
  assert.match(read('playbooks.html'), /<p class="playbook-note">/);
});
