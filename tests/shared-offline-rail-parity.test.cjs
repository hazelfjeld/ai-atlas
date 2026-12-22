'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const app = read('app.js');
const start = app.indexOf('  if(window.ATLAS_OFFLINE){', app.indexOf('function renderNav(){'));
const end = app.indexOf('  // The compact mobile workspace title', start);
assert.ok(start >= 0 && end > start);
const block = app.slice(start, end);

function exercise(offline, withMobile) {
  const link = href => ({href, hidden:false, getAttribute() { return this.href; }, setAttribute(k,v) { this[k] = v; }});
  const daily = 'https://aiupdates.app/whats-new.html';
  const download = 'https://aiupdates.app/downloads/Atlas_Demo_Offline.html';
  const desktop = {daily:link(daily),offline:link(download),demo:link('demo.html'),encyclopedia:link('terms/index.html')};
  const mobile = [link(daily),link(download),link('#/overview'),link('#/dictionary'),link('#/games'),link('#/papers')];
  const nav = {querySelector(selector) { return desktop[selector.match(/data-static="([^"]+)"/)[1]]; }};
  const mobileNav = withMobile ? {querySelectorAll(selector) { assert.equal(selector,'a[href]'); return mobile; }} : null;
  vm.runInNewContext(block, {window:{ATLAS_OFFLINE:offline},nav,mobileNav});
  return {desktop,mobile};
}

test('offline mobile and desktop use the same canonical online-only visibility rule', () => {
  const a = exercise(true,true);
  assert.equal(a.desktop.daily.hidden,true);
  assert.equal(a.desktop.offline.hidden,true);
  assert.deepEqual(a.mobile.map(link=>link.hidden),[true,true,false,false,false,false]);
  assert.equal(a.desktop.demo.href,'#/overview');
  assert.equal(a.desktop.encyclopedia.href,'#/dictionary');
  const recovery = exercise(true,false);
  assert.equal(recovery.desktop.daily.hidden,true);
  assert.equal(recovery.desktop.offline.hidden,true);
});

test('served navigation stays unchanged and script-free offline links retain real destinations', () => {
  const a = exercise(false,true);
  assert.ok(Object.values(a.desktop).every(link=>!link.hidden));
  assert.ok(a.mobile.every(link=>!link.hidden));
  const fallback = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(fallback.includes(block),'fallback embeds exact revised navigation block');
  const menu = fallback.slice(fallback.indexOf('id="discover-mobile-nav"'),fallback.indexOf('</nav></details>',fallback.indexOf('id="discover-mobile-nav"')));
  const anchors = [...menu.matchAll(/<a\b[^>]*href="https:\/\/aiupdates\.app\/(?:whats-new\.html|downloads\/Atlas_Demo_Offline\.html)"[^>]*>/g)].map(m=>m[0]);
  assert.equal(anchors.length,2);
  for(const anchor of anchors){
    assert.match(anchor,/title="Online [^"]*internet required"/);
    assert.doesNotMatch(anchor,/\shidden(?:\s|=|>)/,'native fallback remains available without enhancement');
  }
});
