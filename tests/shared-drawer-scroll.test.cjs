'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const shared = read('site-theme.js');
const start = shared.indexOf('// "toggle" is not reliably bubbling');
const end = shared.indexOf('let lastViewportWasDesktop', start);
assert.ok(start >= 0 && end > start);
function exercise() {
  const handlers = {}, content = {}, inside = {};
  const menu = {scrollTop: 240, contains: node => node === inside};
  const drawer = {open: true, matches: s => s === 'details.site-mobile-chrome__nav',
    querySelector: s => s === ':scope > .site-mobile-chrome__menu' ? menu : null};
  const summary = {parentElement: drawer, matches: s => s === 'details.site-mobile-chrome__nav > summary' || s === 'details.site-mobile-chrome__nav summary'};
  const document = {activeElement: summary, addEventListener: (name, fn) => {handlers[name] = fn;}};
  let isolation = 0;
  vm.runInNewContext(shared.slice(start, end), {document, normalizeResearchEarlyLink() {}, syncSharedDrawerIsolation() {isolation++;}});
  return {handlers, content, inside, menu, drawer, summary, document, isolation: () => isolation};
}
test('opening a long shared drawer resets stale scroll without stealing focus', () => {
  const x = exercise();
  x.handlers.toggle({target:x.drawer});
  assert.equal(x.menu.scrollTop, 0);
  assert.equal(x.document.activeElement, x.summary);
  assert.equal(x.isolation(), 1);
});
test('keyboard wrapping to the outer toggle resets the menu, not the document', () => {
  const x = exercise();
  x.handlers.focusin({target:x.summary});
  assert.equal(x.menu.scrollTop, 0);
  assert.equal(x.document.activeElement, x.summary);
});
test('closed, unrelated and already focused menus keep their position', () => {
  const x = exercise();
  x.drawer.open = false;
  x.handlers.toggle({target:x.drawer});
  x.handlers.focusin({target:x.summary});
  assert.equal(x.menu.scrollTop, 240);
  x.drawer.open = true;
  x.document.activeElement = x.inside;
  x.handlers.toggle({target:x.drawer});
  x.handlers.focusin({target:x.inside});
  x.handlers.toggle({target:{matches:()=>false}});
  assert.equal(x.menu.scrollTop, 240);
  assert.equal(x.document.activeElement, x.inside);
  assert.equal(x.isolation(), 2);
});
test('offline fallback embeds the same shared scroll and focus policy', () => {
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(shared));
});
