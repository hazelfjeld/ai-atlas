'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const css = read('site-chrome.css');

test('script-free editorial previews use the common card surface, focus border and typography', () => {
  assert.match(css, /\.site-static-fallback__stories > li,\s*\.shell:has\(> \.site-chrome\.research-site-chrome\) \.cards > \.card,\s*\.shell:has\(> \.site-chrome\.top\) \.panel,\s*:where\(#edition-content\) \.item\)\{\s*box-sizing:border-box;[\s\S]*?background:var\(--atlas-card-surface\);[\s\S]*?border-radius:11px;/);
  assert.match(css, /\.site-static-fallback__stories > li,\s*\.shell:has\(> \.site-chrome\.research-site-chrome\) \.cards > \.card,\s*:where\(#edition-content\) \.item\):is\(:hover,:focus-within\)\{\s*border-color:var\(--atlas-card-interactive-line\)/);
  assert.match(css, /#edition-content \.item > h3,\s*\.site-static-fallback__stories article > h3,[\s\S]*?font:400 var\(--atlas-card-title-size\)\/var\(--atlas-card-title-leading\)/);
  assert.match(css, /#edition-content \.item > h3 \+ p,\s*\.site-static-fallback__stories article > h3 \+ p\{\s*font-size:14px;\s*line-height:1\.65;/);
  assert.match(css, /\.site-static-fallback__stories h3\{margin:0 0 var\(--atlas-card-heading-after\)\}/);
  assert.doesNotMatch(css, /\.site-static-fallback__stories h3\{[^}]*font-size:/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});

test('news and research previews retain real headings, source links and evidence notes without JavaScript', () => {
  for (const file of ['research.html','whats-new.html']) {
    const html = read(file);
    const stories = html.match(/<ol class="site-static-fallback__stories"[^>]*>([\s\S]*?)<\/ol>/);
    assert.ok(stories, file);
    const cards = [...stories[1].matchAll(/<li><article>([\s\S]*?)<\/article><\/li>/g)];
    assert.ok(cards.length > 0, file);
    for (const [,card] of cards) {
      assert.match(card, /<h3><a href="https:\/\/[^" ]+"[^>]*>[^<]+<\/a><\/h3><p>[^<]+<\/p><small>[^<]+<\/small>/);
    }
  }
});
