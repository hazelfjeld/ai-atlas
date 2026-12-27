'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const script = read('site-theme.js');
const block = script.slice(script.indexOf('/* One field contract for the Discover form'), script.indexOf('\nfunction rememberSearchFocus()'));
assert.ok(block.includes('link.replaceWith(form)'));

function hydrate({focused = true, visible = true, route = '../index.html#/search', discover = false} = {}) {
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
  const node = () => ({attributes: {}, classList: {values: [], add(value) { this.values.push(value); }},
    setAttribute(key, value) { this.attributes[key] = value; }});
  const discoverField = node(), discoverIcon = node(), discoverHint = node(), discoverSubmit = node();
  const discoverForm = {
    ...node(),
    querySelector(selector) { return {'input[type="search"]':discoverField, ':scope > span':discoverIcon,
      ':scope > kbd':discoverHint, ':scope > button[type="submit"]':discoverSubmit}[selector]; }
  };
  const document = {
    get activeElement() { return active; },
    addEventListener(event, callback) { assert.equal(event, 'DOMContentLoaded'); handler = callback; },
    querySelector(selector) { assert.equal(selector, '#global-search'); return discover ? discoverForm : null; },
    querySelectorAll: () => discover ? [] : [link],
    createElement(tag) {
      return {
        ...node(), tag, dataset: {}, children: [],
        append(...children) { this.children.push(...children); },
        getClientRects() { return visible ? [1] : []; },
        focus(options) { active = this; focusOptions = options; }
      };
    }
  };
  vm.runInNewContext(block, {document});
  handler();
  const field = discover ? discoverField : replacement.children.find(child => child.tag === 'input');
  return {field, active, other, body, replacement, focusOptions, discoverForm, discoverIcon, discoverHint, discoverSubmit};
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

test('Discover hydration configures its existing search field without replacing it or stealing focus', () => {
  const result = hydrate({discover:true, focused:false});
  assert.equal(result.active, result.other);
  assert.equal(result.replacement, undefined);
  assert.equal(result.field.type, 'search');
  assert.equal(result.field.maxLength, 200);
  assert.equal(result.field.autocomplete, 'off');
  assert.equal(result.field.attributes['aria-label'], 'Search AI Updates');
  assert.equal(result.discoverForm.attributes.role, 'search');
  assert.ok(result.discoverForm.classList.values.includes('atlas-shared-search-form'));
  assert.ok(result.discoverIcon.classList.values.includes('site-mobile-chrome__search-icon'));
  assert.equal(result.discoverHint.attributes['aria-hidden'], 'true');
  assert.equal(result.discoverSubmit.attributes['aria-label'], 'Submit search');
});

test('offline application embeds the exact shared search hydration behavior', () => {
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(block));
});

test('native and Discover form adornments use the same enhanced component', () => {
  const native = hydrate(), discover = hydrate({discover:true});
  assert.ok(native.replacement.classList.values.includes('atlas-shared-search-form'));
  const hint = native.replacement.children.find(child => child.tag === 'kbd');
  const submit = native.replacement.children.find(child => child.tag === 'button');
  assert.equal(hint.className, discover.discoverHint.className);
  assert.equal(hint.attributes['aria-hidden'], discover.discoverHint.attributes['aria-hidden']);
  assert.equal(submit.className, discover.discoverSubmit.className);
  assert.equal(submit.type, discover.discoverSubmit.type);
  assert.equal(submit.attributes['aria-label'], discover.discoverSubmit.attributes['aria-label']);
});
