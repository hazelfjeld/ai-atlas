'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('editorial evidence tables reuse the shared comparison scroll treatment', () => {
  const cases = [
    ['catalog-review.html', 'matrix-wrap', ['Catalog candidate decisions', 'November 3 pending catalog proposals']],
    ['hardware-review.html', 'evidence-table', ['Reported performance baselines']]
  ];
  for (const [file, legacy, labels] of cases) {
    const html = read(file);
    const regions = [...html.matchAll(new RegExp('<div class="' + legacy + ' compare-scroll" role="region" aria-label="([^"]+)" tabindex="0"><table\\b', 'g'))];
    assert.deepEqual(regions.map(m => m[1]), labels, file);
    assert.equal((html.match(/<table\b/g) || []).length, labels.length);
    assert.match(html, /<th scope="col">/);
  }
  assert.match(read('site-chrome.css'), /:is\(\.compare-table-wrap,\.compare-scroll\):focus-visible\{\s*outline:3px solid/);
});
