'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('initial daily archive loading joins the existing catalog status panel without styling editorial zero states', () => {
  const html = read('whats-new.html');
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-catalog-recovery:begin */')[1].split('/* atlas-shared-catalog-recovery:end */')[0];
  assert.match(html, /<div id="edition-content" aria-busy="true"><div class="empty collection-loading"><strong>Checking published editions…<\/strong><p>Verifying the archive before displaying stories\.<\/p>/);
  assert.equal(html.split('collection-loading').length, 2);
  assert.match(block, /html\.atlas-daily-reader-started body:has\(\.site-chrome\) #edition-content\[aria-busy="true"\] > \.collection-loading,\s*html\.atlas-enhanced body:has\(\.site-chrome\):has\(#tech-export:disabled\) #tech-status:not\(:has\(> button\)\)\{[\s\S]*?border:1px solid var\(--atlas-control-line\);[\s\S]*?border-radius:12px;/);
  assert.match(html, /id="edition-status" role="status" aria-live="polite"/);
  assert.match(html, /html:not\(\.atlas-daily-reader-started\)[^\n]+#edition-content[^\n]+display:none!important/);
  assert.match(html, /<noscript><style>[^\n]+#edition-content[^\n]+display:none!important/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
