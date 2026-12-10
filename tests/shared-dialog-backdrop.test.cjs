'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('shared modal backdrop closes only genuine outside primary-pointer taps', () => {
  const source = read('site-theme.js');
  const start = source.indexOf('function bindSharedDialogBackdrop(');
  const end = source.indexOf('\n}', start) + 2;
  assert.ok(start >= 0 && end > start);
  const bind = vm.runInNewContext(source.slice(start, end) + '\nbindSharedDialogBackdrop;');
  const handlers = new Map();
  const dialog = {open: true, getBoundingClientRect: () => ({left: 10, right: 90, top: 20, bottom: 80}),
    addEventListener(name, callback) { assert.ok(!handlers.has(name)); handlers.set(name, callback); }};
  let closed = 0;
  bind(dialog, () => { closed++; dialog.open = false; });
  const fire = (name, props = {}) => handlers.get(name)({target: dialog, clientX: 5, clientY: 50, isPrimary: true, button: 0, detail: 1, ...props});
  const stayOpen = () => { assert.equal(dialog.open, true); assert.equal(closed, 0); };
  fire('click'); stayOpen();
  fire('pointerdown', {clientX: 50}); fire('click'); stayOpen();
  fire('pointerdown', {target: {}}); fire('click'); stayOpen();
  fire('pointerdown'); fire('click', {clientX: 50}); stayOpen();
  fire('pointerdown', {button: 2}); fire('click'); stayOpen();
  fire('pointerdown', {isPrimary: false}); fire('click'); stayOpen();
  fire('pointerdown'); fire('pointercancel'); fire('click'); stayOpen();
  fire('pointerdown'); fire('click', {detail: 0}); stayOpen();
  fire('pointerdown'); fire('close'); fire('click'); stayOpen();
  fire('pointerdown'); fire('click'); assert.equal(closed, 1); assert.equal(dialog.open, false);
  fire('pointerdown'); fire('click'); assert.equal(closed, 1);
});

test('workspace and native dialogs bind the same helper, including the offline workspace', () => {
  assert.match(read('app.js'), /bindSharedDialogBackdrop\(dialog,closeRecord\)/);
  assert.match(read('checkpoint.js'), /bindSharedDialogBackdrop\(\$\('detail'\), closeRecord\)/);
  assert.match(read('technologies.js'), /bindSharedDialogBackdrop\(\$\('compare-dialog'\)/);
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(read('site-theme.js').replace(/<\/script/g, '<\\/script')));
  assert.match(offline, /bindSharedDialogBackdrop\(dialog,closeRecord\)/);
});
