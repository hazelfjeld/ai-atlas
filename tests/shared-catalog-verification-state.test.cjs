'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const cases = [
  ['technologies.js','tech-status','tech-search','tech-tag','tech-reset','tech-export','tech-results','technology/index.html'],
  ['playbooks.js','status','search','tag','reset','export','playbook-results','data/playbooks-01.json'],
  ['checkpoint.js','loading-status','query','topic','reset','export','results','data/papers-01.json']
];
for (const [file,statusId,searchId,filterId,resetId,exportId,resultsId,recoveryHref] of cases) {
  test(file + ' preserves pending and failed verification states through filter, reset and export actions', async () => {
    const nodes = new Map();
    class Element {
      constructor(tag = 'div') { this.tagName = tag.toUpperCase(); this.children = []; this.listeners = {}; this.value = ''; this.text = ''; this.disabled = false; }
      set textContent(value) { this.text = value; this.children = []; }
      get textContent() { return this.text + this.children.map(n => n.textContent).join(''); }
      addEventListener(name, callback) { this.listeners[name] = callback; }
      replaceChildren(...children) { this.text = ''; this.children = children; }
      append(...children) { this.children.push(...children); }
      click() {}
      remove() {}
    }
    const get = id => { if (!nodes.has(id)) nodes.set(id,new Element()); return nodes.get(id); };
    const fallbackId = file === 'technologies.js' ? 'scriptfree-technology-catalog' :
      file === 'playbooks.js' ? 'scriptfree-playbook-catalog' : 'scriptfree-research-catalog';
    if (fallbackId) get(fallbackId).hidden = false;
    const status = get(statusId);
    status.textContent = 'Loading and verifying catalog…';
    get(exportId).disabled = file !== 'checkpoint.js';
    let finish;
    const pending = new Promise(resolve => { finish = resolve; });
    let exports = 0, reloads = 0;
    const rootClasses = new Set();
    const context = {
      document: {documentElement:{classList:{add:name=>rootClasses.add(name)}},getElementById:get, createElement:tag=>new Element(tag), createTextNode:text=>({textContent:text}), body:new Element('body')},
      window:{addEventListener(){}, atlasSyncResearchNavigation(){}}, location:{hash:'',reload(){reloads++;}},
      fetch:()=>pending, crypto:{subtle:{}}, AbortController, setTimeout, clearTimeout, TextDecoder,
      URL:{createObjectURL(){exports++;return 'blob:test';},revokeObjectURL(){}}, Blob
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file,timeout:2000});
    const exercise = () => {
      get(searchId).value = 'not a match';
      get(searchId).listeners.input();
      get(filterId).listeners.change();
      get(resetId).onclick();
      get(exportId).onclick();
    };
    exercise();
    if (file === 'checkpoint.js') {
      assert.ok(rootClasses.has('atlas-research-reader-started'));
      assert.ok(rootClasses.has('atlas-research-pending-nav'), 'Working hash navigation remains available while loading');
      assert.ok(!rootClasses.has('atlas-research-ready'), 'Pending verification must not expose unverified records');
      assert.ok(!rootClasses.has('atlas-research-failed'));
    }
    assert.equal(status.textContent,'Loading and verifying catalog…');
    if (fallbackId) assert.equal(get(fallbackId).hidden,false,'Pending catalog retains native links');
    assert.equal(get(resultsId).children.length,0);
    assert.equal(exports,0);
    assert.equal(get(exportId).disabled,true);
    finish({ok:false,status:503});
    await new Promise(resolve=>setImmediate(resolve));
    const failure = status.textContent;
    assert.match(failure,/503/);
    assert.match(failure,/No (?:incomplete catalog|partial data|unverified partial data)/);
    exercise();
    assert.equal(status.textContent,failure);
    if (file === 'checkpoint.js') {
      assert.ok(!rootClasses.has('atlas-research-ready'), 'Failed verification must not expose unverified records');
      assert.ok(rootClasses.has('atlas-research-failed'), 'Failed verification hides pending view tabs while leaving recovery available');
    }
    if (fallbackId) assert.equal(get(fallbackId).hidden,false,'Failed verification retains native links');
    assert.equal(get(resultsId).children.length,0);
    assert.equal(exports,0);
    assert.equal(get(exportId).disabled,true);
    const retry = status.children.find(n=>n.tagName==='BUTTON');
    assert.equal(retry.textContent,'Retry loading');
    assert.ok(status.children.some(n=>n.tagName==='A' && n.href===recoveryHref));
    retry.onclick();
    assert.equal(reloads,1);
  });
}
