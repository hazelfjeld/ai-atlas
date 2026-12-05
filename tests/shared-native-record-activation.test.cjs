'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Execute the actual native card factories. Unlike hashchange, activating
// the same title twice must still open a manually closed disclosure.
for (const [file, factory, boundary, record] of [
  ['technologies.js', 'card', '\n// Match the workspace', {id:'TECH-0001',name:'Example technology',tags:[],stages:[],alternatives:[]}],
  ['playbooks.js', 'drawRecord', '\nfunction restoreAnchor', {id:'PB-01',title:'Example playbook',tags:[],technologies:[],technology_ids:[]}],
]) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const start = source.indexOf('function ' + factory + '(');
  const end = source.indexOf(boundary, start);
  assert.ok(start >= 0 && end > start);
  const el = (tag,value,className) => ({
    tag,value,className,children:[],open:false,
    append(...nodes) { this.children.push(...nodes); },
    setAttribute() {},
    addEventListener(type,fn) { this[type]=fn; },
  });
  function fixture() {
    const render = Function('el','line','field','safeLink','selected','releaseUpdates','document',
      source.slice(start,end) + '\nreturn ' + factory + ';')(
        el,()=>{},()=>{},()=>el('a'),new Set(),{},{}
      );
    const walk = n => [n,...n.children.flatMap(walk)];
    const elements = walk(render(record));
    const title = elements.find(n => n.tag==='a' && n.href==='#'+record.id);
    const details = elements.find(n => n.tag==='details');
    assert.ok(title && details);
    assert.equal(typeof title.click,'function');
    return {title,details,activate(props={}) {
      title.click({button:0,preventDefault(){assert.fail('Native link navigation must be preserved');},...props});
    }};
  }
  test(file + ' reopens a closed record on ordinary title activation without a hashchange', () => {
    const page = fixture();
    for (let i=0;i<2;i++) {
      page.details.open=false;
      page.activate();
      assert.equal(page.details.open,true);
      assert.equal(page.title.href,'#'+record.id);
    }
  });
  test(file + ' preserves modified or cancelled native link activations', () => {
    const page = fixture();
    for (const props of [{button:1},{button:2},{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{defaultPrevented:true}]) {
      page.details.open=false;
      page.activate(props);
      assert.equal(page.details.open,false,JSON.stringify(props));
    }
  });
}
