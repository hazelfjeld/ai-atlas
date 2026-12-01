'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('reference section width is shared and excludes wide-content sections and indexes', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-reference-section-measure:begin */')[1]
    ?.split('/* atlas-shared-reference-section-measure:end */')[0];
  assert.ok(block);
  assert.match(block, /:is\(\.term-shell > \.profile-section,\s*\.term-shell:has\(> \.breadcrumb-links\) > \.detail-block,\s*\.review-shell > section,\s*\.shell:has\(> \.site-chrome\.nav\) > main > section\):not\(:has\(> :not\(h2,p,ul,ol\)\)\)\{\s*box-sizing:border-box;\s*max-width:44rem;\s*\}/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
  const term = read('terms/MLD-0470-goodhart-s-law.html');
  assert.match(term, /class="breadcrumb-links"/);
  assert.match(term, /<section class="detail-block\s*">/);
  assert.doesNotMatch(read('terms/index.html'), /class="breadcrumb-links"/);
  for (const file of ['about.html', 'technology/TECH-0216-pytorch.html']) {
    assert.match(read(file), /<section class="profile-section">/);
  }
  assert.match(read('hardware-review.html'), /class="evidence-table"/);
  assert.match(read('catalog-review.html'), /class="matrix-wrap"/);
});
