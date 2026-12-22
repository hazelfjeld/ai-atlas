'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const app = read('app.js');
const render = app.slice(app.indexOf('function renderNav(){'), app.indexOf('\nfunction renderDock(){'));
function fixture(html) {
  const decode = s => s.replaceAll('&amp;', '&');
  const rail = html.slice(html.indexOf('id="navigation"'), html.indexOf('<div class="sidebar-bottom">'));
  const drawer = html.slice(html.indexOf('id="discover-mobile-nav"'), html.indexOf('</nav></details>', html.indexOf('id="discover-mobile-nav"')));
  function link(href, label, view) {
    const attrs = new Map([['href', href]]);
    return {textContent: decode(label), dataset: {view}, classList: {toggle() {}},
      getAttribute: k => attrs.get(k), setAttribute: (k, v) => attrs.set(k, v),
      removeAttribute: k => attrs.delete(k), current: () => attrs.get('aria-current') === 'page',
      querySelector: s => s === 'span:not(.nav-count)' ? {textContent: decode(label)} : null};
  }
  const desktop = [...rail.matchAll(/<a\b[^>]*data-view="([^"]+)"[^>]*href="([^"]+)"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/g)]
    .map(([, view, href, label]) => link(href, label, view));
  const mobile = [...drawer.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)]
    .map(([, href, label]) => link(href, label));
  assert.equal(desktop.length, 10);
  assert.equal(mobile.length, 16);
  assert.equal(mobile.at(-1).textContent, 'Calculators');
  function disclosure(links) {
    let listener;
    return {dataset: {}, open: false,
      querySelector(s) {return s === ':scope > summary' ? {addEventListener(type, fn) {
        assert.equal(type, 'click'); assert.equal(listener, undefined, 'bind once'); listener = fn;
      }} : links.find(a => a.current()) || null;},
      click() {listener(); this.open = !this.open;}};
  }
  const mobileMore = disclosure(mobile.slice(7,15));
  const desktopMore = disclosure(desktop.slice(5));
  const mobileNav = {dataset: {}, querySelectorAll: () => mobile};
  const nav = {querySelectorAll: () => desktop, querySelector(s) {
    const active = desktop.find(a => a.current());
    return s.includes('span:not(.nav-count)') ? active?.querySelector('span:not(.nav-count)') : active;
  }};
  const elements = {navigation: nav, 'discover-mobile-nav': mobileNav,
    'additional-navigation': desktopMore, breadcrumb: {}, 'snapshot-date': {}};
  const ctx = {document: {getElementById: id => elements[id],
    querySelector: s => s.includes('details.site-mobile-chrome__more') ? mobileMore : null},
    window: {}, $: id => elements[id], sets: {}, notebook: {saved: []},
    labels: {search: 'Search AI Updates', queue: 'Review queue'}, view: 'overview',
    D: {meta: {research_checked_on: '2026-11-01'}}, date: x => x, renderDock() {}};
  vm.runInNewContext(render, ctx);
  return {desktop, mobile, mobileNav, mobileMore, desktopMore,
    navigate(view) {ctx.view = view; ctx.renderNav();}};
}
for (const file of ['index.html', 'downloads/Atlas_Demo_Offline.html']) {
  test('missing shared chrome retains canonical selection and disclosure ownership: ' + file, () => {
    const f = fixture(read(file));
    for (const d of f.desktop) {
      f.navigate(d.dataset.view);
      assert.deepEqual(f.mobile.filter(a => a.current()).map(a => a.textContent), [d.textContent]);
      assert.equal(f.mobileMore.open, f.desktop.indexOf(d) >= 5);
      assert.equal(f.desktopMore.open, f.desktop.indexOf(d) >= 5);
    }
    for (const view of ['search', 'queue']) {
      f.navigate(view);
      assert.equal(f.mobile.filter(a => a.current()).length, 0);
      assert.equal(f.mobileMore.open, false);
      assert.equal(f.desktopMore.open, false);
    }
    assert.equal(f.mobileNav.dataset.atlasSelectionRecovered, 'true');
    f.navigate('safety');
    for (const more of [f.mobileMore, f.desktopMore]) {
      more.click(); more.click();
      assert.equal(more.dataset.atlasAutoOpened, undefined);
      assert.equal(more.dataset.atlasManualTouched, 'true');
    }
    f.navigate('dictionary');
    assert.equal(f.mobileMore.open, true);
    assert.equal(f.desktopMore.open, true);
    f.mobileMore.click(); f.desktopMore.click();
    f.navigate('safety');
    assert.equal(f.mobileMore.open, false, 'explicit close is not overridden');
    assert.equal(f.desktopMore.open, false);
  });
}
test('recovery marker disables the script-free Discover default without changing native links', () => {
  const css = read('site-chrome.css');
  assert.match(css, /#discover-mobile-nav:not\(\[data-atlas-selection-recovered\]\) \.site-mobile-chrome__menu > a\[href="#\/overview"\]/);
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(css));
  assert.ok(offline.includes(render));
});
