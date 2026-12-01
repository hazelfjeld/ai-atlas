'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const script = read('site-theme.js');
const block = script.slice(script.indexOf('/* Real search everywhere:'), script.indexOf('\nfunction rememberSearchFocus()'));
assert.ok(block.includes('link.replaceWith(form)'));

function hydrate({focused = true, visible = true, route = '../index.html#/search'} = {}) {
  const other = {}, body = {};
  let active, handler, replacement, focusOptions;
  const link = {
    className: 'site-mobile-chrome__search',
    getAttribute: name => name === 'href' ? route : null,
    querySelector: () => null,
    replaceWith(form) {
      replacement = form;
      if (active === link) active = body;
    }
  };
  active = focused ? link : other;
  const document = {
    get activeElement() { return active; },
    addEventListener(event, callback) { assert.equal(event, 'DOMContentLoaded'); handler = callback; },
    querySelectorAll: () => [link],
    createElement(tag) {
      return {
        tag, dataset: {}, children: [], attributes: {},
        setAttribute(key, value) { this.attributes[key] = value; },
        append(...children) { this.children.push(...children); },
        getClientRects() { return visible ? [1] : []; },
        focus(options) { active = this; focusOptions = options; }
      };
    }
  };
  vm.runInNewContext(block, {document});
  handler();
  const field = replacement.children.find(child => child.tag === 'input');
  return {field, active, other, body, replacement, focusOptions};
}

test('native search hydration retains keyboard focus at root and nested routes', () => {
  for (const route of ['index.html#/search', '../index.html#/search']) {
    const result = hydrate({route});
    assert.equal(result.active, result.field);
    assert.equal(result.focusOptions.preventScroll, true);
    assert.equal(result.field.type, 'search');
    assert.equal(result.replacement.dataset.searchRoute, route);
    assert.equal(result.replacement.attributes.role, 'search');
  }
});

test('native search hydration never steals unrelated focus or focuses a hidden form', () => {
  const untouched = hydrate({focused:false});
  assert.equal(untouched.active, untouched.other);
  const hidden = hydrate({visible:false});
  assert.equal(hidden.active, hidden.body);
});

test('offline application embeds the exact shared search hydration behavior', () => {
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(block));
});
