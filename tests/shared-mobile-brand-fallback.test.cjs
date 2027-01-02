'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('script-free mobile brand uses its original high-contrast rail surface in every page family', () => {
  const css = read('site-chrome.css');
  const selector = /html:not\(\.atlas-enhanced\) \.site-mobile-chrome__menu > \.site-mobile-chrome__brand\{([^}]+)\}/;
  const rule = css.match(selector);
  assert.ok(rule, 'Shared native mobile brand rule exists');
  assert.match(rule[1], /background:var\(--sidebar,#18211e\);color:#f4f5ed/);
  assert.match(css, /\.site-mobile-chrome__brand:focus-visible\{\s*outline-color:var\(--accent,#27664e\)/);
  const routes = ['index.html', 'whats-new.html', 'research.html', 'playbooks.html', 'games.html', 'about.html', 'terms/index.html', 'technology/index.html', 'terms/MLD-1460-shibboleth-trap.html'];
  for (const route of routes) {
    const html = read(route);
    const menu = html.match(/<nav class="[^"]*site-mobile-chrome__menu[^"]*"[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(menu, route + ' uses shared native drawer');
    assert.equal((menu[1].match(/class="site-mobile-chrome__brand"/g) || []).length, 1, route + ' has one real wordmark');
    assert.match(menu[1], /aria-label="AI Updates home"><svg[^>]*aria-hidden="true"/);
  }
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css), 'Offline demo embeds identical shared CSS');
});
