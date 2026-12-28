'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('site-theme.js').split('/* atlas-shared-topic-reveal:begin */')[1].split('/* atlas-shared-topic-reveal:end */')[0];
const window = {};
vm.runInNewContext(source, {window});
function strip({left=0,right=0,width=280,total=500,offset=100,selected=true}={}) {
  return {clientLeft:0, clientWidth:width, scrollWidth:total, scrollLeft:offset,
    getBoundingClientRect:()=>({left:20}),
    querySelector: selector => {
      assert.equal(selector, 'a[aria-current="page"]');
      return selected ? {getBoundingClientRect:()=>({left,right})} : null;
    }};
}
test('shared topic strip reveals clipped selections in either direction without altering an already-visible selection',()=>{
  for(const [bounds,expected] of [[{left:270,right:370},170],[{left:0,right:100},80],[{left:50,right:100},100]]) {
    const nav=strip(bounds); window.atlasRevealSelectedTopic(nav); assert.equal(nav.scrollLeft,expected);
  }
});
test('hidden, nonoverflowing or unselected strips preserve their scroll position',()=>{
  for(const bounds of [{width:0},{total:280},{selected:false}]) {
    const nav=strip(bounds); window.atlasRevealSelectedTopic(nav); assert.equal(nav.scrollLeft,100);
  }
  assert.doesNotThrow(()=>window.atlasRevealSelectedTopic(null));
});
test('both workspaces and offline demo reuse the same implementation',()=>{
  assert.ok(read('site-theme.js').includes("  revealSelectedTopic(nav);\n  document.title"));
  assert.ok(read('app.js').includes("window.atlasRevealSelectedTopic(page.querySelector('.discovery-topics'))"));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(source));
});

test('width changes reveal the selection or focused alternate topic; height changes do not',()=>{
  let resize;
  const alternate = {matches: selector => selector === 'a[href]',getBoundingClientRect:()=>({left:0,right:100})};
  const nav = strip({left:270,right:370});
  nav.contains = element => element === alternate;
  const document = {activeElement:null, querySelector:selector=>{
    assert.equal(selector,'.discovery-topics'); return nav;
  }};
  const window = {innerWidth:1280,addEventListener:(event,callback)=>{
    assert.equal(event,'resize'); resize=callback;
  }};
  vm.runInNewContext(source,{window,document});
  resize(); assert.equal(nav.scrollLeft,100);
  window.innerWidth=390; resize(); assert.equal(nav.scrollLeft,170);
  nav.scrollLeft=100; document.activeElement=alternate;
  window.innerWidth=320; resize(); assert.equal(nav.scrollLeft,80);
  nav.scrollLeft=100;
  document.activeElement=null; window.innerWidth=768; resize();
  assert.equal(nav.scrollLeft,170);
});
