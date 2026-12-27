'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const source = read('site-theme.js');
const landmark = 'nav[aria-label="AI Updates primary navigation"], nav[aria-label="AI Updates sections"]';
const brand = 'nav[aria-label="AI Updates primary navigation"] a[aria-label="AI Updates home"]';
const early = source.split('/* atlas-early-research-activation:begin */')[1].split('/* atlas-early-research-activation:end */')[0];
const canonical = source.split('/* atlas-canonical-research-entry:begin */')[1].split('/* atlas-canonical-research-entry:end */')[0];

test('generated navigation landmarks provide one Research normalization contract across page families', () => {
  for (const file of ['index.html', 'whats-new.html', 'research.html', 'playbooks.html', 'games.html', 'terms/index.html', 'terms/MLD-1428-stein-variational-gradient-descent.html', 'technology/index.html']) {
    const html = read(file);
    assert.match(html, /<nav\b[^>]*aria-label="AI Updates primary navigation"/, file);
    assert.match(html, /<nav\b[^>]*aria-label="AI Updates sections"/, file);
    assert.match(html, /<a\b[^>]*aria-label="AI Updates home"/, file);
  }
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(canonical.trim()));
});

test('shared Research activation respects native and hash routes, nested pages and offline mode', () => {
  for (const [home, prefix, offline] of [['#/overview', '', false], ['index.html#/overview', '', false], ['../index.html#/overview', '../', false], ['#/overview', '', true]]) {
    const old = prefix ? prefix + 'index.html#/papers' : '#/papers';
    function makeLink(kind, href = old, label = 'Research library') {
      return {href, textContent: label,
        closest(selector) { assert.equal(selector, landmark); return kind === 'desktop' || kind === 'mobile' ? {} : null; },
        querySelector() { return null; }, matches(selector) { return kind === 'cta' && selector === '.reading-link a.btn'; },
        getAttribute(name) { assert.equal(name, 'href'); return this.href; },
        setAttribute(name, value) { assert.equal(name, 'href'); this.href = value; }};
    }
    const desktop = makeLink('desktop'), mobile = makeLink('mobile'), outside = makeLink('outside');
    const cta = makeLink('cta', old, 'Open the library'), filtered = makeLink('desktop', old + '?filter=abc');
    const other = makeLink('desktop', old, 'Other destination');
    const links = [desktop, mobile, outside, cta, filtered, other];
    const sandbox = {window: {ATLAS_OFFLINE: offline}, document: {
      querySelector(selector) { assert.equal(selector, brand); return {getAttribute: () => home}; },
      querySelectorAll(selector) { assert.equal(selector, 'a[href]'); return links; }
    }};
    vm.createContext(sandbox);
    vm.runInContext(early + canonical, sandbox);
    sandbox.normalizeResearchEarlyLink({target: {closest(selector) {assert.equal(selector, 'a[href]'); return outside;}}});
    assert.equal(desktop.href, old, 'unrelated link must not trigger normalization');
    sandbox.normalizeResearchEarlyLink({target: {closest() {return mobile;}}});
    for (const link of [desktop, mobile, cta]) assert.equal(link.href, offline ? old : prefix + 'research.html');
    assert.equal(outside.href, old);
    assert.equal(other.href, old);
    assert.equal(filtered.href, old + '?filter=abc');
  }
});
