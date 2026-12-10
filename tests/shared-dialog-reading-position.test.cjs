'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('opening a new dialog resets reading position without moving focus', () => {
  const source = read('site-theme.js');
  const start = source.indexOf('function resetSharedDialogReadingPosition(');
  assert.ok(start >= 0);
  const end = source.indexOf('\n}', start) + 2;
  const reset = vm.runInNewContext(source.slice(start, end) + '\nresetSharedDialogReadingPosition;');
  const dialog = {scrollTop: 600, focus(){assert.fail('must preserve native focus');}};
  const region = {scrollLeft: 450, focus(){assert.fail('must preserve native focus');}};
  reset(dialog, region);
  assert.equal(dialog.scrollTop, 0);
  assert.equal(region.scrollLeft, 0);
  dialog.scrollTop = 300;
  reset(dialog);
  assert.equal(dialog.scrollTop, 0);
});

test('all three opening paths use the same helper after showModal and offline includes the helper', () => {
  assert.match(read('app.js'), /dialog\.showModal\(\);\}\s*if\(typeof resetSharedDialogReadingPosition===\x27function\x27\)resetSharedDialogReadingPosition\(dialog\)/);
  assert.match(read('checkpoint.js'), /\$\('detail'\)\.showModal\(\); \}\s*if \(typeof resetSharedDialogReadingPosition === 'function'\) resetSharedDialogReadingPosition\(\$\('detail'\)\)/);
  assert.match(read('technologies.js'), /\$\('compare-dialog'\)\.showModal\(\);\s*if \(typeof resetSharedDialogReadingPosition === 'function'\) resetSharedDialogReadingPosition\(\$\('compare-dialog'\), \$\('compare-content'\)\)/);
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(read('site-theme.js').replace(/<\/script/g,'<\\/script')));
  assert.ok(offline.includes("dialog.showModal();}if(typeof resetSharedDialogReadingPosition==='function')resetSharedDialogReadingPosition(dialog);else dialog.scrollTop=0;}"));
});
