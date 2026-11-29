const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const bind = source.match(/^function bindControls\(\).*$/m)[0];
function fixture() {
  let inputHandler, pending;
  const local = {value:'',isConnected:true,addEventListener(type,handler){if(type==='input')inputHandler=handler;}};
  const location = {hash:'#/dictionary'};
  const state = {};
  const calls = [];
  const context = {local,location,state,timer:undefined,$:id=>id==='local-query'?local:null,
    document:{querySelectorAll:()=>[]}, clearTimeout:()=>{pending=undefined;},
    setTimeout:fn=>{pending=fn;return 1;},updateURL:()=>calls.push('url'),renderCollection:()=>calls.push('render')};
  vm.runInNewContext(bind+'\nbindControls();',context);
  return {local,location,state,calls,type(value){local.value=value;inputHandler();},flush(){pending?.();}};
}
test('normal collection input still updates its own URL and results',()=>{
  const f=fixture();f.type('transformer');f.flush();assert.equal(f.state.q,'transformer');assert.deepEqual(f.calls,['url','render']);
});
test('a detached search field cannot change a newly rendered workspace',()=>{
  const f=fixture();f.type('old query');f.local.isConnected=false;f.location.hash='#/technologies';f.flush();assert.equal(f.state.q,undefined);assert.deepEqual(f.calls,[]);
});
test('a pending search cannot overwrite a new hash before its route handler',()=>{
  const f=fixture();f.type('old query');f.location.hash='#/technologies';f.flush();assert.equal(f.state.q,undefined);assert.deepEqual(f.calls,[]);
});
test('a same-section replacement cancels the old debounce',()=>{
  assert.match(source,/function route\(\)\{\s*\/\/ Cancel pending input from the workspace being replaced\.\s*clearTimeout\(timer\);/);
});
