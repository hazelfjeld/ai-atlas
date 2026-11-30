'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('interactive workspace titles use the Discover and reference heading scale at every breakpoint', () => {
  const brand = read('brand.css');
  const shared = '.page-head h1,.term-shell > .hero:not(:has(.discover-heading)) h1,.discover-heading h1{';
  assert.equal(brand.split(shared).length - 1, 3);
  assert.ok(brand.includes(shared + "font:400 clamp(40px,4.2vw,56px)/1.08 Georgia,"));
  for (const size of [45, 43]) assert.ok(brand.includes(shared + 'font-size:' + size + 'px}'));
  assert.doesNotMatch(brand, /\.page-head h1\{font-size:/);
});

test('workspace lead and label reuse the shared editorial typography without changing action links', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-introduction-copy:begin */')[1]
    .split('/* atlas-shared-introduction-copy:end */')[0];
  assert.equal(block.split(':is(.page-head > div:first-child > p,').length - 1, 2);
  assert.ok(block.includes('max-width:70ch'));
  assert.ok(block.includes('font-size:17px'));
  assert.ok(block.includes('font-size:16px'));
  assert.ok(block.includes('.page-head > div:first-child > p{margin-top:16px}'));
  assert.ok(css.includes('.page-head .eyebrow,\n.discover-heading .eyebrow,'));
  assert.match(read('app.js'), /class="page-head".*class="head-actions"/);
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(css));
  assert.ok(offline.includes(read('brand.css')));
});
