'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('Escape dismisses focused mobile More before the shared outer drawer', () => {
  const source = read('site-theme.js');
  const start = source.indexOf("document.addEventListener('keydown', (event) => {", source.indexOf('/* The native details menu works without scripts;'));
  const end = source.indexOf('// A tap or keyboard activation', start);
  assert.ok(start >= 0 && end > start);
  let handler, outerOpen = true, outerCloses = 0, focused = 'child';
  const more = {open:true, dataset:{atlasAutoOpened:'true'}, querySelector(selector) {
    assert.equal(selector, ':scope > summary');
    return {focus() { focused = 'summary'; }};
  }};
  const document = {
    addEventListener(type, fn) { assert.equal(type, 'keydown'); handler = fn; },
    querySelectorAll() { return outerOpen ? [{}] : []; },
    activeElement: {closest(selector) {
      assert.equal(selector, 'details.site-mobile-chrome__nav[open] details.site-mobile-chrome__more[open]');
      return more.open && focused !== 'primary' ? more : null;
    }},
  };
  vm.runInNewContext(source.slice(start, end), {document, closeSharedDrawers(options) {
    assert.equal(options.restoreFocus, true);
    outerOpen = false; outerCloses++; focused = 'outer';
  }});
  const escape = (alreadyHandled = false) => {
    let prevented = alreadyHandled;
    handler({key:'Escape', defaultPrevented:alreadyHandled, preventDefault() { prevented = true; }});
    return prevented;
  };
  escape(true);
  assert.equal(more.open, true);
  assert.equal(escape(), true);
  assert.equal(more.open, false);
  assert.equal(more.dataset.atlasAutoOpened, undefined);
  assert.equal(more.dataset.atlasManualTouched, 'true');
  // The exact parser-loaded ownership helper also serves the hydrated router.
  const syncStart = source.indexOf('function syncAutomaticDisclosure(');
  const syncEnd = source.indexOf("if (typeof window !== 'undefined') window.atlasSyncAutomaticDisclosure", syncStart);
  vm.runInNewContext(source.slice(syncStart, syncEnd) + '\nsyncAutomaticDisclosure(more, true);', {more});
  assert.equal(more.open, false, 'a same-section render must not undo Escape');
  assert.equal(focused, 'summary');
  assert.equal(outerOpen, true);
  assert.equal(outerCloses, 0);
  assert.equal(escape(), true);
  assert.equal(focused, 'outer');
  assert.equal(outerCloses, 1);
  outerOpen = true; more.open = true; focused = 'primary';
  assert.equal(escape(), true);
  assert.equal(outerCloses, 2, 'Escape outside nested More still dismisses the drawer');
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(source), 'offline embeds exact shared runtime');
});
