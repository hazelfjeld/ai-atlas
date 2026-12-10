'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('checkpoint.js');

test('native record open and dismissal share the same permalink updater', () => {
  const open = source.slice(source.indexOf('function showRecord('), source.indexOf('function writeRecordRoute('));
  const close = source.slice(source.indexOf('function closeRecord('), source.indexOf('function card('));
  assert.match(open, /if \(opener\) writeRecordRoute\(record\.id\)/);
  assert.match(close, /writeRecordRoute\(null\);\s*dialog\.close\(\)/);
  const route = source.slice(source.indexOf('function routeState('), source.indexOf('function download('));
  const updater = source.slice(source.indexOf('function writeRecordRoute('), source.indexOf('// Match Discover: dismiss'));
  for (const file of JSON.parse(read('publication.json')).files) {
    for (const record of JSON.parse(read(file.path))) {
      const view = file.kind;
      const location = new URL('https://aiupdates.app/research.html#/' + view + '?q=a&keep=1');
      const original = location.href;
      const state = {atlasNativeSearchQuery: 'reward hacking', marker: 'keep'};
      let changes = 0;
      const history = {state, replaceState(next, title, url) {
        assert.equal(next, state); changes++; location.href = url;
      }};
      const update = vm.runInNewContext(route + updater + '\nwriteRecordRoute;', {URL, URLSearchParams, location, history});
      update(record.id);
      assert.equal(new URLSearchParams(location.hash.split('?')[1]).get('record'), record.id);
      assert.equal(changes, 1);
      update(record.id); assert.equal(changes, 1, 'same record must not rewrite history');
      update(null); assert.equal(location.href, original); assert.equal(changes, 2);
      update(null); assert.equal(changes, 2, 'already closed route must stay intact');
    }
  }
});
