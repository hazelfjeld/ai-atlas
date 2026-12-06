'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'checkpoint.js'), 'utf8');

function node(tag = 'div') {
  return {tag, children: [], textContent: '', value: '', hidden: false, disabled: false,
    attributes: new Map(), classes: new Set(),
    addEventListener(type, fn) { this[type] = fn; },
    append(...children) { this.children.push(...children); },
    add(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; if (tag === 'select') this.value = ''; },
    setAttribute(key, value) { this.attributes.set(key, value); },
    removeAttribute(key) { this.attributes.delete(key); },
    classList: {toggle() {}, add() {}},
  };
}

async function load(sharedAvailable) {
  const nodes = new Map();
  const views = ['papers', 'alerts', 'coverage'].map(nav => {
    const link = node('a'); link.dataset = {nav};
    link.classList.toggle = (key, active) => active ? link.classes.add(key) : link.classes.delete(key);
    return link;
  });
  const ready = new Set(), calls = [], listeners = {};
  const document = {
    getElementById(id) { if (!nodes.has(id)) nodes.set(id, node(['topic','kind'].includes(id) ? 'select' : 'div')); return nodes.get(id); },
    querySelectorAll(selector) { assert.equal(selector, '.research-local-nav a[data-nav]'); return views; },
    createElement: node,
    createTextNode: text => ({textContent: text}),
    documentElement: {classList: {add: key => ready.add(key)}},
    body: node('body'),
  };
  const window = {addEventListener(type, fn) { listeners[type] = fn; }};
  if (sharedAvailable) window.atlasSyncResearchNavigation = view => calls.push(view);
  const location = {hash: '#papers'};
  vm.runInNewContext(source, {document, window, location, URL, URLSearchParams, TextDecoder,
    AbortController, setTimeout, clearTimeout, crypto: webcrypto,
    Option: function(text, value) { this.text = text; this.value = value; },
    fetch: async file => ({ok: true, arrayBuffer: async () => {
      const bytes = fs.readFileSync(path.join(root, file));
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    }})});
  for (let i = 0; i < 100 && !ready.has('atlas-research-ready') &&
    !document.getElementById('loading-status').textContent.includes('could not load'); i++)
    await new Promise(resolve => setTimeout(resolve, 5));
  return {document, views, ready, calls, navigate(hash) {location.hash = hash; listeners.hashchange();}};
}

for (const sharedAvailable of [false, true]) {
  test('Verified Research stays usable with shared chrome ' + (sharedAvailable ? 'available' : 'unavailable'), async () => {
    const page = await load(sharedAvailable), get = id => page.document.getElementById(id);
    assert.ok(page.ready.has('atlas-research-ready'), get('loading-status').textContent);
    assert.match(get('loading-status').textContent, /40 research\/safety records loaded/);
    assert.equal(get('export').disabled, false);
    assert.equal(get('results').children.length, 30);
    page.navigate('#alerts');
    assert.equal(get('results').children.length, 10);
    assert.equal(get('section-label').textContent, 'SAFETY OBSERVATORY');
    page.navigate('#coverage');
    assert.equal(get('collection').hidden, true);
    assert.equal(get('coverage').hidden, false);
    page.navigate('#papers');
    assert.equal(get('results').children.length, 30);
    if (sharedAvailable) assert.deepEqual(page.calls, ['papers', 'alerts', 'coverage', 'papers']);
    else assert.deepEqual(page.views.filter(link => link.attributes.get('aria-current') === 'page').map(link => link.dataset.nav), ['papers']);
  });
}
