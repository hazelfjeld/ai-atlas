'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'site-chrome.css'), 'utf8');
const offline = fs.readFileSync(path.join(root, 'downloads/Atlas_Demo_Offline.html'), 'utf8');

test('shared desktop hover cannot impersonate the current navigation section', () => {
  const start = '/* atlas-rail-hover-not-current:begin */';
  const end = '/* atlas-rail-hover-not-current:end */';
  assert.equal(css.split(start).length, 2);
  assert.equal(css.split(end).length, 2);
  const rule = css.slice(css.indexOf(start), css.indexOf(end) + end.length);
  assert.match(rule, /#navigation > \.site-chrome__links a\.nav-link/);
  assert.match(rule, /\.site-chrome \.site-chrome__links a/);
  assert.match(rule, /:hover:not\(\[aria-current\]\):not\(\.active\)/);
  assert.match(rule, /background:transparent!important/);
  assert.match(rule, /text-decoration:underline!important/);
  // The offline single-file build must carry exactly the same shared rule.
  assert.equal(offline.split(rule).length, 2);
});


test('shared mobile hover does not reuse the active row fill in either drawer mode', () => {
  const rule = css.split('/* atlas-rail-hover-not-current:begin */')[1]
    .split('/* atlas-rail-hover-not-current:end */')[0];
  const selector = '.site-mobile-chrome__menu a:not(.site-mobile-chrome__brand):hover:not([aria-current])';
  assert.ok(rule.includes('@media (max-width:650px)'));
  const hover = rule.split(selector+'{')[1].split('}')[0];
  assert.match(hover, /background:transparent;/);
  assert.match(hover, /text-decoration:underline;/);
  assert.match(hover, /color:var\(--ink/);
  assert.ok(rule.includes('html.atlas-enhanced .site-mobile-chrome '+selector));
  assert.ok(!css.includes('.site-mobile-chrome__menu a:hover,'));
  assert.match(css, /\.site-mobile-chrome__menu a\[aria-current=page\]/);
  assert.match(css, /\.site-mobile-chrome__menu a\[aria-current\]\{\s*background:#374b3c/);
  assert.ok(offline.includes(css), 'offline fallback embeds the same mobile and desktop hover rules');
});
