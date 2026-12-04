'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const script = read('site-theme.js');
const block = script.match(/\/\* atlas-native-catalog-counts:begin \*\/\s*const counts = (\{[^\n]+\});\s*\/\* atlas-native-catalog-counts:end \*\//);
const counts = JSON.parse(read('publication.json')).published_counts;

test('native rail counts are generated from the published catalog and bundled offline', () => {
  assert.ok(block);
  assert.deepEqual(JSON.parse(block[1]), {
    'index.html#/dictionary': counts.terms,
    'index.html#/technologies': counts.technologies,
  });
  const css = read('site-chrome.css');
  assert.match(css, /#navigation > \.site-chrome__links > a\.nav-link > \.nav-count,\s*\.site-chrome \.site-chrome__links a\[data-atlas-catalog-count\]::after\{/);
  assert.match(css, /content:attr\(data-atlas-catalog-count\)/);
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(css));
  assert.ok(offline.includes(block[0]));
  assert.match(script, /syncSharedNativeCatalogCounts\(desktopPrimary\)/);
});

test('shared native enhancement preserves destination labels, routes and active state', () => {
  const fn = script.slice(script.indexOf('function syncSharedNativeCatalogCounts('),
    script.indexOf("document.addEventListener('DOMContentLoaded', () => {\n  // Discover has no native"));
  const make = (href, label) => {
    const attrs = {href, 'aria-current': 'page'};
    return {attrs, textContent:label, getAttribute:key=>attrs[key], setAttribute:(key,value)=>{attrs[key]=value;}};
  };
  const dictionary = make('../index.html#/dictionary', 'Concept dictionary');
  const technology = make('index.html#/technologies', 'Technology profiles');
  const games = make('index.html#/games', 'Games');
  const external = make('https://example.com/index.html#/dictionary', 'External');
  const links = [dictionary, technology, games, external];
  const context = {primary:{querySelectorAll:()=>links}};
  vm.runInNewContext(fn+'\nsyncSharedNativeCatalogCounts(null);\nsyncSharedNativeCatalogCounts(primary);\nsyncSharedNativeCatalogCounts(primary);', context);
  for (const [link,count] of [[dictionary,counts.terms],[technology,counts.technologies]]) {
    const formatted = count.toLocaleString('en-US');
    assert.equal(link.attrs['data-atlas-catalog-count'], formatted);
    assert.equal(link.attrs['aria-label'],link.textContent);
    assert.equal(link.attrs['aria-description'],formatted+' catalog records');
    assert.equal(link.attrs['aria-current'],'page');
  }
  assert.equal(dictionary.attrs.href,'../index.html#/dictionary');
  assert.equal(technology.attrs.href,'index.html#/technologies');
  assert.equal(games.attrs['data-atlas-catalog-count'],undefined);
  assert.equal(external.attrs['data-atlas-catalog-count'],undefined);
});
