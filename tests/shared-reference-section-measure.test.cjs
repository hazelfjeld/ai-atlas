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
  assert.match(block, /:is\(\.term-shell > \.profile-section,\s*\.term-shell:has\(> \.breadcrumb-links\) > \.detail-block,\s*\.review-shell > section,\s*\.shell:has\(> \.site-chrome\.nav\) > main > section\):not\(:has\(> :not\(h2,p,ul,ol\)\)\),\s*body:has\(> \.site-chrome\.term-nav\) > main\.term-shell:has\(> :is\(\.breadcrumb-links,\.profile-section\)\) > :is\(\.hero,\.notice\)\{\s*box-sizing:border-box;\s*max-width:44rem;\s*\}/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
  const term = read('terms/MLD-0470-goodhart-s-law.html');
  assert.match(term, /class="breadcrumb-links"/);
  assert.match(term, /<section class="detail-block\s*">/);
  assert.doesNotMatch(read('terms/index.html'), /class="breadcrumb-links"/);
  for (const file of ['about.html', 'technology/TECH-0216-pytorch.html']) {
    assert.match(read(file), /<section class="profile-section">/);
  }
  // Wide editorial tables retain their page-specific wrappers and reuse shared scrolling.
  assert.equal((read('hardware-review.html').match(/<div class="evidence-table compare-scroll" role="region" aria-label="[^"]+" tabindex="0"><table\b/g) || []).length, 1);
  assert.equal((read('catalog-review.html').match(/<div class="matrix-wrap compare-scroll" role="region" aria-label="[^"]+" tabindex="0"><table\b/g) || []).length, 2);
});

test('the shared reference desk includes article headers and notices but not directory headers', () => {
  for (const file of ['terms/MLD-0470-goodhart-s-law.html', 'technology/TECH-0216-pytorch.html', 'about.html']) {
    const html = read(file);
    assert.match(html, /<nav class="site-chrome term-nav"/);
    assert.match(html, /<main class="term-shell">/);
    assert.match(html, /<header class="hero"/);
    assert.match(html, /class="breadcrumb-links"|<section class="profile-section">/);
    if (file !== 'about.html') assert.match(html, /<p class="notice">/);
  }
  for (const file of ['terms/index.html', 'technology/index.html']) {
    const html = read(file);
    assert.doesNotMatch(html, /class="breadcrumb-links"|<section class="profile-section">/);
    assert.match(html, file === "terms/index.html" ? /All concepts, A–Z/ : /class="reference-grid"/);
  }
});
