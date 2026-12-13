'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
test('empty results span the shared responsive reading panel in both site frames', () => {
  const css = read('site-chrome.css');
  const rule = css.split('/* atlas-shared-empty-state:begin */')[1].split('/* atlas-shared-empty-state:end */')[0];
  assert.match(rule, /\.app-shell \.empty,\s*body:has\(\.site-chrome\) :is\(#tech-results,#results,#playbook-results\) > \.empty,\s*body:has\(\.site-chrome\) #edition-content > \.collection-empty\{[\s\S]*?grid-column:1\/-1;[\s\S]*?width:100%;[\s\S]*?background:var\(--atlas-control-surface\);[\s\S]*?border:1px dashed var\(--atlas-control-line\);[\s\S]*?border-radius:12px;/);
  assert.doesNotMatch(rule, /display:\s*none|visibility:|position:\s*absolute/);
  assert.match(rule, /\.collection-empty > h3,\s*\.app-shell \.empty > h3\{[\s\S]*?font:650 17px\/1\.3/);
  assert.match(rule, /\.collection-empty > p\{\s*color:var\(--atlas-control-muted\);\s*font-size:13px;\s*line-height:1\.6;/);
  assert.match(rule, /\.collection-empty > \.btn,[\s\S]*?min-height:44px/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
test('only empty results adopt the panel; real result and reset handlers remain', () => {
  assert.match(read('app.js'), /function empty\(title,body,action=''\)\{return `<div class="empty">/);
  for (const [file, count, target, reset] of [
    ['technologies.js','matches','tech-results','tech-reset'],
    ['checkpoint.js','current','results','reset'],
    ['playbooks.js','matching','playbook-results','reset'],
  ]) {
    const line = read(file).split('\n').find(s => s.includes(`if (!${count}.length)`));
    assert.ok(line.includes(`$('${target}').append(typeof sharedCollectionEmpty === 'function' ? sharedCollectionEmpty(`));
    assert.ok(line.includes(`, '${reset}') : `));
    assert.match(line, /: (?:el|element)\('p',.*'empty'\)\);/);
  }
  assert.match(read('technologies.js'), /\$\('tech-reset'\)\.onclick=/);
  assert.match(read('checkpoint.js'), /\$\('reset'\)\.onclick =/);
  assert.match(read('playbooks.js'), /\$\('reset'\)\.onclick =/);
  assert.match(read('app.js'), /data-action="clear-search">Clear search/);
  assert.match(read('app.js'), /case'clear-search':goto\('search'\);break;/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes('data-action="clear-search">Clear search'));
});
test('archive filter emptiness shares the result panel without relabeling editorial zeros or failures', () => {
  const source = read('whats-new.js');
  assert.match(source, /if\(!visible&&\([^\n]+\)\)content\.append\(typeof sharedCollectionEmpty === 'function' \? sharedCollectionEmpty\('Try a broader topic or search\. This is not a claim that no AI news occurred\.', 'reset-filters'\)/);
  // Only the filtered-result fallback and the index-failure recovery may use
  // the shared panel; genuine editorial zero sections retain their own copy.
  assert.equal(source.split('collection-empty').length, 3);
  assert.match(source, /const recovery=element\('div',undefined,'empty collection-empty'\);/);
  assert.match(source, /recovery\.append\(element\('h3','Daily archive unavailable'\),element\('p','No unverified headlines are shown when the edition index cannot be validated\.'\),retry\);/);
  assert.match(source, /\$\('edition-content'\)\.replaceChildren\(recovery\);/);
  assert.match(source, /s\.append\(element\('p',emptySectionCopy\[kind\],'empty'\)\)/);
  assert.match(source, /\$\('reset-filters'\)\.addEventListener\('click'/);
});
test('shared recovery uses text and delegates to the real reset with focus preserved', () => {
  const source = read('site-theme.js');
  const helper = source.slice(source.indexOf('function sharedCollectionEmpty('));
  const calls = [];
  const reset = {disabled:false, focus:()=>calls.push('focus'), click:()=>calls.push('click')};
  const document = {getElementById:id=>id==='actual-reset'?reset:null, createElement:tag=>({tag, append(...children){this.children=children;},addEventListener(type,fn){this[type]=fn;}})};
  const fn = vm.runInNewContext(helper+'\nsharedCollectionEmpty', {document});
  const panel = fn('<untrusted text>', 'actual-reset');
  assert.equal(panel.className,'empty collection-empty');
  assert.equal(panel.children[0].tag,'h3');
  assert.equal(panel.children[1].textContent,'<untrusted text>');
  assert.equal(panel.children[2].type,'button');
  panel.children[2].click();
  assert.deepEqual(calls,['focus','click']);
  reset.disabled=true; panel.children[2].click();
  fn('message','missing').children[2].click();
  assert.deepEqual(calls,['focus','click']);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(helper));
});
