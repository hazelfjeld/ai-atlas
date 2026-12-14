'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('shared rail footer owns compact spacing and isolates the snapshot from editorial styles', () => {
  const css = read('site-chrome.css');
  const rail = css.split('/* Shared rail footer:')[1].split('/* atlas-unified-desktop-rail-frame:begin */')[0];
  assert.match(rail, /\.sidebar-bottom\{margin-top:auto;padding:20px 12px 0\}/);
  assert.match(rail, /\.sidebar-bottom \.snapshot\{[^}]*margin:0\}/);
  assert.doesNotMatch(rail, /\n\.snapshot(?:\s|\{)/);
  assert.match(rail, /\.sidebar-bottom>a\{[^}]*min-height:44px/);
  assert.match(rail, /:is\(\.app-shell > \.sidebar,nav\.site-chrome\) \.sidebar-bottom>a\{padding:0;justify-content:flex-start\}/);
  assert.match(rail, /\.sidebar-bottom\{flex:0 0 auto;[^}]*padding:20px 12px 0/);
  for (const page of ['index.html','whats-new.html','about.html','research.html','playbooks.html','technologies.html','games.html']) {
    const html = read(page);
    assert.ok(html.includes('site-chrome.css'), page);
    assert.ok(html.includes('sidebar-bottom'), page);
    assert.match(html, /Coverage &(amp;)? collection status/, page);
  }
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css), 'Offline fallback embeds the exact shared stylesheet');
});
