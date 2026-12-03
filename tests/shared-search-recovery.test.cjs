'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('app.js').split('/* atlas-search-recovery:begin */')[1]
  ?.split('/* atlas-search-recovery:end */')[0];
assert.ok(source);
function fixture({enhanced=false, query='  reward & safety  ', hash='#/overview', missing=false}={}) {
  let handler, registered=0, marked=false, dispatched=0, prevented=false;
  const form={addEventListener(type, callback){assert.equal(type,'submit'); registered++; handler=callback;},querySelector(){return {value:query};},classList:{add(name){assert.equal(name,'atlas-search-recovery'); marked=true;}}};
  const window={location:{hash},dispatchEvent(event){assert.equal(event.type,'hashchange');dispatched++;}};
  const document={documentElement:{classList:{contains(name){assert.equal(name,'atlas-enhanced');return enhanced;}}},getElementById(id){assert.equal(id,'global-search');return missing?null:form;}};
  vm.runInNewContext(source,{document,window,Event:class{constructor(type){this.type=type;}},encodeURIComponent});
  handler?.({preventDefault(){prevented=true;}});
  return {registered,marked,hash:window.location.hash,dispatched,prevented};
}
test('missing shared chrome: search encodes query and stays on page',()=>assert.deepEqual(fixture(),{registered:1,marked:true,hash:'#/search?q=reward%20%26%20safety',dispatched:0,prevented:true}));
test('normal shared chrome: no additional listener or visual marker',()=>assert.deepEqual(fixture({enhanced:true}),{registered:0,marked:false,hash:'#/overview',dispatched:0,prevented:false}));
test('empty query opens search',()=>assert.equal(fixture({query:'  '}).hash,'#/search'));
test('same query dispatches route refresh',()=>assert.equal(fixture({query:'reward',hash:'#/search?q=reward'}).dispatched,1));
test('missing form is safe',()=>assert.equal(fixture({missing:true}).registered,0));
test('offline uses the same recovery behavior and exact shared CSS',()=>{
  const offline=read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(source));
  assert.ok(offline.includes(read('site-chrome.css')));
});
