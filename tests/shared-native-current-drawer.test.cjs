'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const shared = fs.readFileSync('site-theme.js', 'utf8');
const handler = shared.slice(shared.indexOf('// A tap or keyboard activation'), shared.indexOf('// A newly rendered record'));
function click({current, destination = current, open = true, target = '', download = false, modifier = {}}) {
  let listener, prevented = 0, closed = 0;
  const link = {href: destination, target, hasAttribute: name => name === 'download' && download};
  const document = {addEventListener: (_, fn) => { listener = fn; }};
  vm.runInNewContext(handler, {document, window: {location: {href: current}},
    normalizeResearchEarlyLink() {}, closeSharedDrawers(options) { assert.equal(options.restoreFocus, true); closed++; }});
  listener({button: 0, target: {closest: selector =>
    open && selector === 'details.site-mobile-chrome__nav[open] a[href]' ? link : null},
    preventDefault() { prevented++; }, ...modifier});
  return {prevented, closed};
}
test('reselecting the exact current native route closes the drawer without reloading', () => {
  for (const path of ['whats-new.html','research.html','games.html','playbooks.html','about.html','terms/index.html','technology/index.html']) {
    const current = 'https://aiupdates.app/' + path;
    assert.deepEqual(click({current}), {prevented: 1, closed: 1}, path);
  }
});
test('different URLs, modified clicks, downloads and closed drawers retain navigation', () => {
  const current = 'https://aiupdates.app/research.html';
  for (const options of [{destination:current+'?q=agent'}, {destination:current+'#/alerts'},
    {destination:'https://aiupdates.app/index.html#/overview'}, {open:false}, {download:true}, {target:'_blank'},
    {modifier:{button:1}}, {modifier:{defaultPrevented:true}},
    ...['ctrlKey','metaKey','shiftKey','altKey'].map(key=>({modifier:{[key]:true}}))])
    assert.deepEqual(click({current,...options}), {prevented:0,closed:0});
  assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(shared));
});

test('workspace history transitions release the shared drawer, not filter changes or synthetic rerenders', () => {
  const start = shared.indexOf('function dismissSharedDrawerOnHashChange(');
  const end = shared.indexOf('// Restoring a page from the back/forward cache', start);
  assert.ok(start >= 0 && end > start);
  let listener, open = true, closed = 0;
  vm.runInNewContext(shared.slice(start, end), {
    document: {querySelector: () => open ? {} : null},
    window: {addEventListener(type, callback) { assert.equal(type, 'hashchange'); listener = callback; }},
    closeSharedDrawers(options) { assert.equal(options.restoreFocus, true); open = false; closed++; }
  });
  const oldURL = 'https://aiupdates.app/research.html#/alerts';
  listener({}); listener({oldURL, newURL: oldURL});
  assert.equal(closed, 0);
  listener({oldURL, newURL: 'https://aiupdates.app/research.html#/papers'});
  assert.equal(closed, 1);
  listener({oldURL, newURL: 'https://aiupdates.app/research.html#/coverage'});
  assert.equal(closed, 1);
  open = true;
  listener({oldURL: 'https://aiupdates.app/index.html#/dictionary?q=agent',
    newURL: 'https://aiupdates.app/index.html#/dictionary'});
  assert.equal(closed, 1);
  assert.equal(open, true);
  listener({oldURL: 'https://aiupdates.app/index.html#/dictionary',
    newURL: 'https://aiupdates.app/index.html#/overview'});
  assert.equal(closed, 2);
  open = true;
  listener({oldURL: 'https://aiupdates.app/research.html#/papers?q=agent',
    newURL: 'https://aiupdates.app/research.html#/papers'});
  assert.equal(closed, 2);
  assert.equal(open, true);
});
