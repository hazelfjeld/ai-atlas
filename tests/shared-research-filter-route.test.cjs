'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'checkpoint.js'), 'utf8');
function fixture(href) {
  const location = new URL(href), fields = new Map(), writes = [];
  const state = {atlasNativeSearchQuery:'global search', other:1};
  const field = id => {
    if (!fields.has(id)) fields.set(id, {value:'', events:{}, options:[],
      addEventListener(name, fn){this.events[name]=fn;},
      replaceChildren(...children){this.children=children; this.options=children; this.value='';},
      add(option){this.options.push(option);}, append(){}, close(){this.open=false;}
    });
    return fields.get(id);
  };
  const records = {papers:[{id:'p1',title:'Alpha',tags:['A'],published_at:'2026-11-01'}, {id:'p2',title:'Beta',tags:['B'],published_at:'2026-11-01'}],alerts:[{id:'a1',title:'Alpha report',kind:'incident',tags:['A'],published_at:'2026-11-01'},{id:'a2',title:'Alpha evaluation',kind:'evaluation',tags:['A'],published_at:'2026-11-01'}]};
  const history = {state, replaceState(next, title, url){assert.equal(next,state); writes.push(url); location.href=url;}};
  const loaded = source.replace(/start\(\);\s*\}\)\(\);\s*$/, `
    Object.assign(rows, records); manifest = {}; card = record => record;
    showRecord = record => { selected.id=record.id; };
    globalThis.actions = {route, writeRecordRoute}; route();
  })();`);
  const selected = {}, rootClasses = new Set();
  const context = {URL,URLSearchParams,location,history,records,selected,
    Option:class {constructor(label,value){this.label=label;this.value=value;}},
    document:{documentElement:{classList:{add:name=>rootClasses.add(name)}},getElementById:field,querySelectorAll:()=>[],createElement:()=>({})},window:{addEventListener(){}}};
  vm.runInNewContext(loaded,context);
  assert.ok(rootClasses.has('atlas-research-reader-started'));
  const params=()=>new URLSearchParams(location.hash.split('?')[1]);
  return {field,location,writes,params,selected,actions:context.actions};
}
test('Research input and topic survive a shareable record URL, then reset without losing other state',()=>{
  const f=fixture('https://aiupdates.app/research.html#/papers?keep=1');
  f.field('query').value='Alpha'; f.field('query').events.input();
  f.field('topic').value='A'; f.field('topic').events.change();
  assert.equal(f.params().get('q'),'Alpha'); assert.equal(f.params().get('topic'),'A');
  assert.equal(f.field('result-count').textContent,'1 of 2 papers · newest publication first');
  f.actions.writeRecordRoute('p1');
  const reopened=fixture(f.location.href);
  assert.equal(reopened.selected.id,'p1'); assert.equal(reopened.field('query').value,'Alpha'); assert.equal(reopened.field('topic').value,'A');
  assert.equal(reopened.field('result-count').textContent,f.field('result-count').textContent);
  reopened.actions.writeRecordRoute(null); reopened.field('reset').onclick();
  assert.equal(reopened.location.hash,'#/papers?keep=1');
  assert.equal(reopened.field('result-count').textContent,'2 of 2 papers · newest publication first');
});
test('Safety report type and topic restore only valid options, without creating history entries',()=>{
  const f=fixture('https://aiupdates.app/research.html#/alerts?q=Alpha&topic=A&kind=incident');
  assert.equal(f.field('kind').value,'incident'); assert.equal(f.field('topic').value,'A');
  assert.equal(f.field('result-count').textContent,'1 of 2 report records · newest publication first');
  assert.equal(f.writes.length,0);
  f.field('kind').value='evaluation'; f.field('kind').events.change();
  assert.equal(f.params().get('kind'),'evaluation');
  assert.equal(f.field('results').children[0].id,'a2');
  const invalid=fixture('https://aiupdates.app/research.html#/alerts?topic=invalid&kind=invalid');
  assert.equal(invalid.field('topic').value,''); assert.equal(invalid.field('kind').value,'');
  assert.equal(invalid.field('result-count').textContent,'2 of 2 report records · newest publication first');
});
