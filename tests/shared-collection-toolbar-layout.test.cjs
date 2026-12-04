'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('native collection toolbars share a search-first layout sized by available width', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-collection-toolbar-layout:begin */')[1]?.split('/* atlas-shared-collection-toolbar-layout:end */')[0];
  assert.ok(block);
  const group = 'body:has(.site-chrome) :is(.tech-controls,.playbook-tools,#collection > .controls)';
  assert.ok(block.includes('@media screen{'));
  assert.ok(block.includes(group + '{\n    display:flex;\n    flex-wrap:wrap;'));
  assert.ok(block.includes(group + ' > label{\n    flex:1 1 12rem;\n    min-width:0;'));
  assert.ok(block.includes(group + ' > label:has(> input[type="search"]){\n    flex-basis:100%;'));
  assert.ok(block.includes(group + ' > label > :is(input[type="search"],select){\n    max-width:none;'));
  assert.doesNotMatch(block, /\border\s*:/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('native collection controls retain search, filter and action DOM order', () => {
  for (const [file,ids] of [
    ['technologies.html',['tech-search','tech-section','tech-tag','tech-stage','tech-reset']],
    ['playbooks.html',['search','tag','reset','export']],
    ['research.html',['query','topic','kind','reset']]
  ]) {
    const html = read(file);
    let previous = -1;
    for (const id of ids) {
      const current = html.indexOf('id="' + id + '"');
      assert.ok(current > previous, file + ': ' + id + ' must follow earlier controls');
      previous = current;
    }
  }
});
