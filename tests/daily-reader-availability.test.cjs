'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const C = require('../daily-core.js');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const script = read('whats-new.js');
function fixture(core, fetch) {
  const classes = new Set(['atlas-enhanced']), nodes = new Map();
  const document = {
    documentElement: {classList: {add: name => classes.add(name)}},
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, {addEventListener() {}, setAttribute(name, value) {this[name] = value;}, replaceChildren(...children) {this.children = children;}});
      return nodes.get(id);
    },
    createElement(tag) { return {tag, append(...children) {this.children = children;}}; }
  };
  let reloads = 0;
  const window = {AtlasDailyCore: core, location: {search: '', reload() {reloads++;}}};
  return {classes, nodes, reloads: () => reloads, run: () => vm.runInNewContext(script, {window, document, fetch, AbortController, setTimeout, clearTimeout})};
}
test('daily archive chrome does not imply the reader started', () => {
  const html = read('whats-new.html');
  assert.match(html, /html:not\(\.atlas-daily-reader-started\) :is\(main > header \.aside,#edition-status,main > \.panel,#edition-content,\.edition-footnotes\)\{display:none!important\}/);
  assert.match(html, /id="scriptfree-daily-archive"/);
  assert.match(html, /html\.atlas-daily-ready #scriptfree-daily-archive\{display:none!important\}/);
  const f = fixture(undefined, () => assert.fail('Missing core must not fetch'));
  f.run();
  assert.equal(f.classes.has('atlas-daily-reader-started'), false);
  assert.equal(f.classes.has('atlas-daily-ready'), false);
});
test('actual archive work exposes progress and preserves recovery on request failure', async () => {
  let fail;
  const f = fixture(C, () => new Promise((_, reject) => {fail = reject;}));
  f.run();
  assert.equal(f.classes.has('atlas-daily-reader-started'), true);
  assert.equal(f.classes.has('atlas-daily-ready'), false);
  fail(new Error('interrupted'));
  await new Promise(resolve => setImmediate(resolve));
  assert.match(f.nodes.get('edition-status').textContent, /Daily archive unavailable: interrupted/);
  assert.equal(f.nodes.get('edition-content')['aria-busy'], 'false');
  const panel = f.nodes.get('edition-content').children[0];
  assert.equal(panel.className, 'empty collection-empty');
  assert.equal(panel.children[0].textContent, 'Daily archive unavailable');
  const retry = panel.children[2];
  assert.equal(retry.tag, 'button');
  assert.equal(retry.textContent, 'Retry loading');
  retry.onclick();
  assert.equal(f.reloads(), 1);
  assert.equal(f.classes.has('atlas-daily-ready'), false);
});
