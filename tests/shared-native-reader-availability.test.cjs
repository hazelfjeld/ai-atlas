'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

for (const [page, reader, query, reset] of [
  ['technologies', 'tech-reader', 'tech-search', 'tech-reset'],
  ['playbooks', 'playbook-reader', 'search', 'reset'],
]) {
  test(page + ': collection controls require their own reader, not just theme enhancement', () => {
    const html = read(page + '.html');
    assert.ok(html.includes('<div id="' + reader + '" hidden>'));
    assert.doesNotMatch(html, /\bsite-js-only\b/, 'Reader readiness must not depend on shared appearance initialization');
    const preview = html.indexOf('id="scriptfree-' + (page === 'technologies' ? 'technology' : 'playbook') + '-catalog"');
    assert.ok(preview > html.indexOf('id="' + reader + '"'));
    assert.ok(html.slice(0, preview).trimEnd().endsWith('<section class="site-static-fallback"'));
    assert.ok(!read('site-theme.js').includes(reader), 'Theme alone must not reveal this reader');

    const controls = new Map();
    const get = id => {
      if (!controls.has(id)) controls.set(id, {
        hidden: id === reader, handlers: {},
        addEventListener(name, handler) { this.handlers[name] = handler; },
      });
      return controls.get(id);
    };
    let requested = false;
    vm.runInNewContext(read(page + '.js'), {
      document: {getElementById: get},
      window: {addEventListener() {}},
      crypto: {subtle: {}}, AbortController, TextDecoder,
      setTimeout: () => 1, clearTimeout() {},
      fetch() {
        requested = true;
        assert.equal(get(reader).hidden, false, 'Reader reveals controls before requesting data');
        assert.equal(typeof get(query).handlers.input, 'function', 'Early input is handled');
        assert.equal(typeof get(reset).onclick, 'function', 'Reset is handled');
        return new Promise(() => {});
      },
    });
    assert.equal(requested, true, 'Reader starts its normal loading path');
    assert.equal(get(reader).hidden, false);
  });
}
