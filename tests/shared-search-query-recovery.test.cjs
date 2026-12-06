'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('app.js').split('/* atlas-search-query-recovery:begin */')[1]
  ?.split('/* atlas-search-query-recovery:end */')[0];
assert.ok(source);
function fixture({view='search', previousView='search', query='ablation study', previousQuery='distillation', routeInitialized=true, draft='draft', shared=false, missing=false}={}) {
  const field = {value:draft};
  const calls = [];
  const window = shared ? {atlasSyncDiscoverSearchQuery(...args){calls.push(args);}} : {};
  vm.runInNewContext(source, {window, view, state:{q:query}, previousView, previousQuery, routeInitialized,
    $: id => {assert.equal(id,'global-query'); return missing ? null : field;}});
  return {value:field.value, calls};
}
test('recovery restores direct, changed, and revisited search queries', () => {
  assert.equal(fixture({routeInitialized:false,previousQuery:'ablation study'}).value,'ablation study');
  assert.equal(fixture().value,'ablation study');
  assert.equal(fixture({previousView:'dictionary',previousQuery:'ablation study'}).value,'ablation study');
  assert.equal(fixture({query:''}).value,'');
});
test('recovery leaves a same-route draft, other workspaces, and missing fields alone', () => {
  assert.equal(fixture({previousQuery:'ablation study'}).value,'draft');
  assert.equal(fixture({view:'dictionary'}).value,'draft');
  assert.equal(fixture({missing:true}).value,'draft');
});
test('normal operation delegates exclusively to the shared helper', () => {
  assert.deepEqual(fixture({shared:true}), {value:'draft',calls:[['search','ablation study']]});
  assert.deepEqual(fixture({shared:true,view:'dictionary'}).calls,[['dictionary','ablation study']]);
});
test('offline embeds the same query recovery source', () => {
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(source));
});
