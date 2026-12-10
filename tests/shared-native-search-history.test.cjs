'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('site-theme.js');
const submitSource = source.split('/* atlas-shared-search-submit:begin */')[1]
  .split('/* atlas-shared-search-submit:end */')[0];
const restoreSource = source.slice(source.indexOf('function restoreNativeSearchQuery('),
  source.indexOf('/* Real search everywhere:'));

function restore(state) {
  const field = {value:''};
  vm.runInNewContext(restoreSource + '\nrestoreNativeSearchQuery(field);',
    {window:{history:{state}}, field});
  return field.value;
}
function submit({state=null, value='  reward hacking  ', native=true, restricted=false}={}) {
  let handler, destination, focus=0, writes=0;
  const history = {state, replaceState(next, title, ...url) {
    if (restricted) throw new Error('history unavailable');
    assert.equal(title, '');
    assert.equal(url.length, 0);
    this.state = next; writes++;
  }};
  const location = {hash:'#/overview', assign(url) {destination=url;}};
  vm.runInNewContext(submitSource, {
    document:{addEventListener(name, fn) {assert.equal(name,'submit'); handler=fn;}},
    window:{history, location},
    rememberSearchFocus(){focus++;}
  });
  handler({target:{
    matches:()=>true,
    dataset:native?{searchRoute:'../index.html#/search'}:{},
    querySelector:()=>({value})
  }, preventDefault(){}});
  return {state:history.state, destination, focus, writes, hash:location.hash};
}

test('native submit saves only its history entry and preserves existing state', () => {
  const result=submit({state:{existing:'keep'}});
  assert.equal(result.state.existing,'keep');
  assert.equal(restore(result.state),'reward hacking');
  assert.equal(result.destination,'../index.html#/search?q=reward%20hacking');
  assert.equal(result.focus,1);
  assert.equal(result.writes,1);
  assert.equal(restore(null),'','a fresh entry has no previous query');
});

test('empty native submission replaces an older query; malformed state is ignored', () => {
  assert.equal(restore(submit({state:{atlasNativeSearchQuery:'old'},value:' '}).state),'');
  assert.equal(restore({atlasNativeSearchQuery:42}),'');
  assert.equal(restore({atlasNativeSearchQuery:'x'.repeat(201)}),'');
  assert.equal(submit({state:42}).state,42);
  assert.equal(submit({value:'x'.repeat(201)}).writes,0);
});

test('restricted history never prevents search; Discover retains its hash routing', () => {
  const blocked=submit({restricted:true});
  assert.equal(blocked.destination,'../index.html#/search?q=reward%20hacking');
  assert.equal(blocked.focus,1);
  const discover=submit({native:false});
  assert.equal(discover.writes,0);
  assert.equal(discover.hash,'#/search?q=reward%20hacking');
});

test('native hydration restores the field from the shared source without adding autofocus', () => {
  assert.match(source,/configureSharedSearchField\(form, field\);\s*restoreNativeSearchQuery\(field\);/);
  assert.doesNotMatch(restoreSource,/\.focus\(|autofocus/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(source));
});

test('Research deep-record dismissal preserves native search history and filter URL', () => {
  const checkpoint = read('checkpoint.js');
  const routeSource = checkpoint.slice(checkpoint.indexOf('function routeState()'),
    checkpoint.indexOf('function download('));
  const closeSource = checkpoint.slice(checkpoint.indexOf('function writeRecordRoute('),
    checkpoint.indexOf('function card(record)'));
  const url = 'https://aiupdates.app/research.html#/papers?q=a&record=PAPER-2610.40627';
  for (const state of [null, {atlasNativeSearchQuery:'reward hacking', other:'keep'}]) {
    const writes = [];
    let focused = false;
    const dialog = {open:true, close(){this.open=false;}};
    const history = {state, replaceState(next, title, href){writes.push([next,title,href]);}};
    vm.runInNewContext(routeSource + closeSource + '\ncloseRecord();', {
      $:id=>id==='detail'?dialog:{focus(){focused=true;}},
      recordReturnFocus:null, history, location:new URL(url), URL, URLSearchParams
    });
    assert.deepEqual(writes, [[state,'','https://aiupdates.app/research.html#/papers?q=a']]);
    assert.equal(dialog.open,false);
    assert.equal(focused,true);
  }
});
