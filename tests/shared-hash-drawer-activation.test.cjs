'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const shared = read('site-theme.js');
const start = shared.indexOf('// A tap or keyboard activation');
const end = shared.indexOf('// The same desktop More', start);
assert.ok(start >= 0 && end > start, 'use the real shared delegated click handler');
const handler = shared.slice(start, end);
function exercise({href = '#/dictionary', hash = '#/dictionary?q=transformer', pending = false,
    open = true, target = '', download = false, event = {}} = {}) {
  const calls = [];
  let listener;
  const link = {target, getAttribute: () => href, hasAttribute: name => name === 'download' && download};
  const document = {
    addEventListener: (type, fn) => { assert.equal(type, 'click'); listener = fn; },
    getElementById: id => id === 'catalog-loading' ? (pending ? {} : null) :
      id === 'main' ? {focus: () => calls.push('main')} : null,
  };
  vm.runInNewContext(handler, {document, window: {location: {hash}},
    normalizeResearchEarlyLink() {}, rememberSearchFocus() {},
    closeSharedDrawers: options => { assert.equal(options.restoreFocus, true); calls.push('close'); }});
  listener({button: 0, target: {closest: selector =>
    selector.includes('[open]') && open && href.startsWith('#/') ? link : null}, ...event});
  return calls;
}
test('same-workspace filter reset dismisses the shared drawer before and after hydration', () => {
  for (const pending of [false, true]) {
    assert.deepEqual(exercise({pending}), ['close', 'main']);
    assert.deepEqual(exercise({pending, hash: '#/dictionary'}), ['close']);
    assert.deepEqual(exercise({pending, hash: '#/overview'}), ['close', 'main']);
  }
});
test('closed drawers, cross-document links, downloads and modified activations retain native behavior', () => {
  for (const options of [{open:false}, {href:'research.html'}, {href:'../index.html#/dictionary'},
      {target:'_blank'}, {download:true}, {event:{defaultPrevented:true}}, {event:{button:1}},
      ...['ctrlKey','metaKey','shiftKey','altKey'].map(key => ({event:{[key]:true}}))])
    assert.deepEqual(exercise(options), []);
});
test('one shared owner, including the single-file fallback', () => {
  assert.doesNotMatch(read('app.js'), /\$\('discover-mobile-nav'\)\.addEventListener\('click'/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(handler));
});
