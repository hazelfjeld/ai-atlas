'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const script = read('site-theme.js');
const start = script.indexOf('function focusSharedDesktopRail() {');
const stop = script.indexOf('\n// Close a native shared drawer', start);
assert.ok(start >= 0 && stop > start, 'shared focus implementation available');
const exercise = script.slice(start, stop) + '\nfocusSharedDesktopRail();';

function node(id, seen, visible = true) {
  return {
    focus(options) {
      assert.equal(options.preventScroll, true);
      seen.push(id);
    },
    getClientRects: () => visible ? [{}] : [],
    closest: () => null,
  };
}
function run(selectors) {
  vm.runInNewContext(exercise, {
    document: { querySelector: key => selectors[key] || null },
  });
}

test('responsive keyboard focus respects a collapsed native secondary disclosure', () => {
  const seen = [], link = node('hidden-current', seen, false);
  const summary = node('visible-more-summary', seen);
  link.closest = selector => {
    assert.match(selector, /site-chrome__more:not\(\[open\]\)/);
    return { querySelector: key => key === ':scope > summary' ? summary : null };
  };
  run({
    'nav.site-chrome a[aria-current], #sidebar a[aria-current]': link,
    '.site-chrome__brand': node('brand', seen),
  });
  assert.deepEqual(seen, ['visible-more-summary'],
    'do not focus an invisible aria-current link or reopen user-collapsed More');
});

test('responsive keyboard focus preserves expanded native secondary link', () => {
  const seen = [], link = node('active-current', seen);
  run({
    'nav.site-chrome a[aria-current], #sidebar a[aria-current]': link,
    '.site-chrome__brand': node('brand', seen),
  });
  assert.deepEqual(seen, ['active-current']);
});

test('Discover secondary navigation follows the same collapsed focus policy', () => {
  const seen = [], link = node('hidden-discover-current', seen, false);
  const summary = node('discover-more-summary', seen);
  link.closest = selector => {
    assert.match(selector, /additional-navigation:not\(\[open\]\)/);
    return { querySelector: () => summary };
  };
  run({
    'nav.site-chrome a[aria-current], #sidebar a[aria-current]': link,
    '#sidebar .brand': node('discover-brand', seen),
  });
  assert.deepEqual(seen, ['discover-more-summary']);
});

test('responsive focus follows the current link outside the primary and More groups', () => {
  const seen = [];
  run({
    'nav.site-chrome a[aria-current], #sidebar a[aria-current]': node('calculators', seen),
    '.site-chrome__brand': node('brand', seen),
  });
  assert.deepEqual(seen, ['calculators']);
  const html = read('calculators.html');
  assert.match(html, /class="calculator-rail-link"[^>]*aria-current="page"/);
});

test('hidden or absent current rail link falls back to a visible brand', () => {
  const seen = [];
  run({
    'nav.site-chrome a[aria-current], #sidebar a[aria-current]': node('hidden', seen, false),
    '.site-chrome__brand': node('visible-brand', seen),
  });
  assert.deepEqual(seen, ['visible-brand']);
  seen.length = 0;
  run({ '#sidebar .brand': node('discover-brand', seen), '#navigation a': node('discover-first-link', seen) });
  assert.deepEqual(seen, ['discover-brand']);
});

test('browser handoff and offline demo retain the shared responsive focus fix', () => {
  const browser = read('tests/site-deployment-browser.py');
  assert.match(browser, /closed desktop More preserves visible focus/);
  for (const page of ['research.html','demo.html']) {
    const html=read(page);
    assert.match(html, /details class="site-chrome__more" open/);
    assert.match(html, /aria-current="location"/);
  }
  const directory=read('terms/index.html');
  assert.match(directory, /details class="site-chrome__more">/);
  assert.match(directory, /href="\.\.\/index\.html#\/dictionary" aria-current="location"/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(script),
    'offline fallback embeds the exact updated shared script');
});


/* One shared pointer/keyboard dismissal policy for native and Discover rails. */
const helperStart = script.indexOf('function dismissInactiveDesktopMore(');
const helperEnd = script.indexOf("document.addEventListener('pointerdown'", helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart);
const sharedDismissSource = script.slice(helperStart, helperEnd);
assert.ok(script.includes("document.addEventListener('focusin', event => {\n  dismissInactiveDesktopMore(event.target);"), 'keyboard focus uses shared dismissal helper');
const outsideBlock = script.split('/* atlas-shared-desktop-more-dismiss:begin */')[1]
  ?.split('/* atlas-shared-desktop-more-dismiss:end */')[0];
function exerciseOutsideDismiss(width, active = 'article') {
  assert.ok(outsideBlock, 'shared desktop dropdown dismissal exists');
  let pointer;
  const focused = [];
  const menu = name => {
    const result = {
      open: true,
      contains(target) { return target === this || target?.inside === this; },
      querySelector(selector) {
        if (selector === '.site-chrome__more-links a[aria-current], .nav-more-links a[aria-current]')
          return this.hasCurrent ? {} : null;
        assert.equal(selector, ':scope > summary');
        return {focus(options) {
          assert.equal(options.preventScroll, true);
          focused.push(name);
        }};
      },
    };
    return result;
  };
  const discover = menu('Discover'), native = menu('native');
  const doc = {
    activeElement: active === 'native' ? {inside:native} :
      active === 'Discover' ? {inside:discover} : {},
    addEventListener(type, listener) {
      assert.equal(type, 'pointerdown');
      pointer = listener;
    },
    querySelectorAll(selector) {
      assert.equal(selector, 'details.site-chrome__more[open], details#additional-navigation[open]');
      return [discover, native].filter(x => x.open);
    },
  };
  const events = vm.runInNewContext(sharedDismissSource +
    '\n({ pointer:(event)=>{' + outsideBlock + '\n}, keyboard:(event)=>dismissInactiveDesktopMore(event.target) })',
    {window:{innerWidth:width},document:doc});
  pointer = events.pointer;
  assert.equal(typeof pointer, 'function');
  return {discover, native, focused, pointer, keyboard:events.keyboard};
}
test('outside pointer closes shared desktop More without blocking the destination', () => {
  const state = exerciseOutsideDismiss(1280);
  const event = {target:{}, defaultPrevented:false};
  state.pointer(event);
  assert.equal(state.discover.open, false);
  assert.equal(state.native.open, false);
  assert.deepEqual(state.focused, []);
  assert.equal(event.defaultPrevented, false);
});
test('inside pointer preserves its disclosure, outside then restores prior keyboard focus', () => {
  const state = exerciseOutsideDismiss(960, 'native');
  state.pointer({target:{inside:state.native}});
  assert.equal(state.native.open, true);
  assert.equal(state.discover.open, false);
  assert.deepEqual(state.focused, []);
  state.pointer({target:{}});
  assert.equal(state.native.open, false);
  assert.deepEqual(state.focused, ['native']);
});
test('mobile and no-JavaScript navigation remain intact with offline parity', () => {
  const state = exerciseOutsideDismiss(390, 'Discover');
  state.pointer({target:{}});
  assert.equal(state.discover.open, true);
  assert.equal(state.native.open, true);
  assert.deepEqual(state.focused, []);
  for (const page of ['index.html','research.html','whats-new.html','terms/index.html'])
    assert.match(read(page), /More sections/, 'script-free secondary links: ' + page);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(script),
    'offline standalone embeds the exact current shared script');
});

test('active secondary destination remains visible on outside desktop content interaction', () => {
  const state = exerciseOutsideDismiss(1280, 'article');
  state.native.hasCurrent = true;
  state.pointer({target:{}});
  assert.equal(state.native.open, true, 'Research active section cannot disappear behind closed More');
  assert.equal(state.discover.open, false, 'inactive Discover More can still dismiss');
  state.native.hasCurrent = false;
  state.pointer({target:{}});
  assert.equal(state.native.open, false, 'inactive secondary disclosure dismisses normally');
});

test('keyboard focus leaving native and Discover More closes only inactive desktop disclosures', () => {
  const state = exerciseOutsideDismiss(1280);
  state.keyboard({target:{inside:state.native}});
  assert.equal(state.native.open, true, 'focus within a disclosure must retain it');
  assert.equal(state.discover.open, false, 'other inactive disclosure is dismissed');
  state.keyboard({target:{}});
  assert.equal(state.native.open, false, 'Tabbing to workspace content dismisses inactive More');
  assert.deepEqual(state.focused, [], 'focus stays on the newly focused destination');
});
test('keyboard focus preserves active secondary section and script-free/mobile behavior', () => {
  const desktop = exerciseOutsideDismiss(1280);
  desktop.native.hasCurrent = true;
  desktop.keyboard({target:{}});
  assert.equal(desktop.native.open, true, 'current secondary section stays revealed');
  assert.equal(desktop.discover.open, false);
  const mobile = exerciseOutsideDismiss(390);
  mobile.keyboard({target:{}});
  assert.equal(mobile.native.open, true);
  assert.equal(mobile.discover.open, true);
});

test('desktop-to-mobile focus follows the entire shared rail, not only Discover links', () => {
  const start = script.indexOf('let lastDesktopRailFocus = null;');
  const end = script.indexOf('// Restore a saved appearance', start);
  assert.ok(start >= 0 && end > start);
  const source = script.slice(start, end);
  for (const family of ['Discover', 'native']) {
    for (const control of ['brand', 'appearance', 'coverage', 'section', 'content']) {
      const listeners = {};
      const body = {}, documentElement = {};
      let focused = 0;
      const target = {
        closest(selector) {
          const scopes = selector.split(',');
          return control !== 'content' && (family === 'native'
            ? scopes.includes('.site-chrome')
            : scopes.includes('#sidebar') || (control === 'section' && scopes.includes('#navigation'))) ? {} : null;
        },
        matches: () => false,
        getClientRects: () => [],
      };
      const document = {
        body, documentElement, activeElement: target,
        addEventListener(type, fn) { listeners[type] = fn; },
        querySelector(selector) {
          assert.equal(selector, 'details.site-mobile-chrome__nav summary');
          return { focus(options) {
            assert.equal(options.preventScroll, true);
            focused++;
          } };
        },
      };
      const window = { innerWidth: 768, addEventListener(type, fn) { listeners[type] = fn; } };
      vm.runInNewContext(source, {
        window, document, normalizeResearchEarlyLink() {}, syncSharedDrawerIsolation() {},
        closeSharedDrawers() {}, focusSharedDesktopRail() {},
      });
      listeners.focusin({ target });
      window.innerWidth = 390;
      // The browser can drop the focused rail control when CSS hides it.
      document.activeElement = control === 'content' ? target : body;
      listeners.resize();
      assert.equal(focused, control === 'content' ? 0 : 1, family + ': ' + control);
    }
  }
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(script),
    'offline standalone embeds the exact updated focus policy');
});

// An element in an overflowing rail has client rects even when clipped. The
// common drawer handoff must reveal its focus without moving the article.
test('responsive focus reveals clipped active links in either desktop rail', () => {
  for (const [brandSelector, edge, bounds, expected] of [
    ['.site-chrome__brand', 'below', {top:640,bottom:684}, 188],
    ['#sidebar .brand', 'above', {top:10,bottom:54}, 66],
    ['#sidebar .brand', 'inside', {top:200,bottom:244}, 100],
  ]) {
    const seen = [], link = node(edge, seen);
    const rail = {scrollTop:100, clientTop:0, clientHeight:600,
      getBoundingClientRect:()=>({top:0})};
    // Above case tests a 40px top inset from a clipped/offset rail.
    if (edge === 'above') rail.getBoundingClientRect=()=>({top:40});
    link.getBoundingClientRect=()=>bounds;
    link.closest=selector=>selector==='nav.site-chrome, #sidebar'?rail:null;
    run({'nav.site-chrome a[aria-current], #sidebar a[aria-current]':link,
      [brandSelector]:node('brand',seen)});
    assert.deepEqual(seen,[edge]);
    assert.equal(rail.scrollTop,expected);
  }
});
