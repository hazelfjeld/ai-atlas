'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
test('Discover and native global footers use the same responsive wrapping rule', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-footer-layout:begin */')[1].split('/* atlas-shared-footer-layout:end */')[0];
  assert.match(block, /@media \(min-width:851px\)\{\s*\.site-chrome__footer,\s*body:has\(\.site-chrome\) footer\{\s*display:flex;\s*flex-wrap:wrap;\s*justify-content:space-between;\s*align-items:baseline;\s*gap:8px 20px;/);
  assert.match(block, /@media \(max-width:850px\)\{\s*\.site-chrome__footer,\s*body:has\(\.site-chrome\) footer\{display:block\}/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes('<style>' + css + '</style>'));
  for (const page of ['index.html', 'whats-new.html', 'about.html', 'research.html', 'games.html', 'playbooks.html', 'terms/MLD-0470-goodhart-s-law.html', 'technology/TECH-0216-pytorch.html']) {
    assert.match(read(page), /<footer class="(?:main-footer )?site-chrome__footer">/);
  }
});
