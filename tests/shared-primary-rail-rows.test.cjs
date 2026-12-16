'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');

test('Discover and native primary rail rows use the same desktop type and dimensions', () => {
  const css = read('site-chrome.css');
  const frame = css.split('/* atlas-unified-desktop-rail-frame:begin */')[1]
    ?.split('/* atlas-unified-desktop-rail-frame:end */')[0];
  assert.ok(frame);
  const shared = /#navigation > \.site-chrome__links > a\.nav-link,\s*\.site-chrome \.site-chrome__links a(?:,\s*#navigation > details\.nav-more \.nav-more-links a\.nav-link,\s*nav\.site-chrome > details\.site-chrome__more \.site-chrome__more-links a)?\{([^}]+)\}/g;
  const rules = [...frame.matchAll(shared)].map(m => m[1]);
  assert.equal(rules.length, 3);
  for (const declaration of ['min-height:44px', 'padding:11px 12px!important', 'font-size:13px!important', 'line-height:1.55!important', 'gap:4px'])
    assert.ok(rules[0].includes(declaration), declaration);
  assert.match(frame, /@media \(min-width:651px\) and \(max-width:1200px\)/);
  assert.ok(rules[1].includes('font-size:12px!important'));
  assert.ok(rules[2].includes('padding-inline:8px!important'));
  assert.match(frame, /a\.nav-link > \.nav-count\{\s*flex:none;padding:2px 3px;/);
  assert.ok(read('index.html').includes(`<span class="nav-count">${JSON.parse(read('publication.json')).published_counts.terms.toLocaleString('en-US')}</span>`));
  assert.ok(read('index.html').includes(`<span class="nav-count">${JSON.parse(read('publication.json')).published_counts.technologies}</span>`));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});

test('Secondary rail rows share the compact primary spacing and start alignment', () => {
  const css = read('site-chrome.css');
  const frame = css.split('/* atlas-unified-desktop-rail-frame:begin */')[1]
    .split('/* atlas-unified-desktop-rail-frame:end */')[0];
  assert.match(frame, /#navigation > \.site-chrome__links > a\.nav-link,\s*\.site-chrome \.site-chrome__links a,\s*#navigation > details\.nav-more \.nav-more-links a\.nav-link,\s*nav\.site-chrome > details\.site-chrome__more \.site-chrome__more-links a\{\s*padding-inline:8px!important;gap:4px;/);
  assert.match(frame, /#navigation > details\.nav-more \.nav-more-links a\.nav-link > \.nav-count\{\s*flex:none;padding:2px 3px;/);
  const secondary = css.split('/* atlas-shared-secondary-rows:begin */')[1]
    .split('/* atlas-shared-secondary-rows:end */')[0];
  assert.match(secondary, /#navigation > details\.nav-more \.nav-more-links a\.nav-link,\s*nav\.site-chrome > details\.site-chrome__more \.site-chrome__more-links a\{[^}]*justify-content:flex-start;[^}]*text-align:start;/);
});

test('Secondary rail resource grouping uses one route-keyed desktop boundary', () => {
  const css = read('site-chrome.css');
  const secondary = css.split('/* atlas-shared-secondary-rows:begin */')[1]
    .split('/* atlas-shared-secondary-rows:end */')[0];
  assert.match(secondary, /@media \(min-width:651px\)/);
  assert.match(secondary, /\.nav-more-links > \.nav-separator\{display:none\}/);
  assert.match(secondary, /:is\(#navigation > details\.nav-more \.nav-more-links > a\[data-static="demo"\],\s*nav\.site-chrome > details\.site-chrome__more \.site-chrome__more-links > a\[href\$="demo\.html"\]\)\{\s*position:relative;margin-block-start:20px;/);
  assert.match(secondary, /::after\{\s*content:"";position:absolute;inset-inline:8px;top:-12px;\s*border-top:1px solid #405043;pointer-events:none;/);
  for (const file of ['index.html', 'whats-new.html', 'research.html', 'terms/index.html']) {
    const disclosure = read(file).match(/<details class="(?:nav-more|site-chrome__more)"[^>]*>[\s\S]*?<\/details>/)?.[0];
    assert.ok(disclosure, file);
    const anchors = [...disclosure.matchAll(/<a\b[^>]*>/g)].map(m => m[0]);
    assert.equal(anchors.length, 8, file);
    assert.match(anchors[5], /href="(?:\.\.\/)?demo\.html"/, file);
  }
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(css));
  assert.match(offline, /data-static="demo" href="#\/overview"/);
});
