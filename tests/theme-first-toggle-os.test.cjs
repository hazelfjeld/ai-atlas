'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const shared = read('site-theme.js'), app = read('app.js');
const offline = read('downloads/Atlas_Demo_Offline.html');
const start = shared.indexOf('function syncSharedThemeAction(');
const end = shared.indexOf('\nfunction restoreSharedThemeAfterHistory()', start);
assert.ok(start >= 0 && end > start, 'shared appearance action is defined');
const implementation = shared.slice(start, end);

function setup({osDark, saved, allowStorage = true, blockedStorage = false, discover = true}) {
  const dataset = saved ? {theme:saved} : {};
  let listener, stored, writes = 0;
  const primary = {attributes:{}, setAttribute(key,value) {this.attributes[key]=value;},
    addEventListener(event, cb) {assert.equal(event,'click'); assert.equal(listener,undefined); listener=cb;}};
  const mobile = {attributes:{}, setAttribute(key,value) {this.attributes[key]=value;}};
  const sandbox = {
    document:{documentElement:{dataset},
      querySelector(selector) {assert.equal(selector,'#sidebar #theme-toggle'); return discover ? primary : null;},
      getElementById(id) {assert.equal(id,'theme-toggle'); return discover ? primary : null;},
      querySelectorAll(selector) {assert.equal(selector,'.site-chrome__theme-toggle'); return [mobile];}},
    window:{matchMedia(query) {assert.equal(query,'(prefers-color-scheme: dark)'); return {matches:osDark};}},
    themePersistenceAllowed:allowStorage,
    localStorage:{setItem(key,value) {assert.equal(key,'atlas.theme'); writes++; if(blockedStorage) throw Error('blocked'); stored=value;}}
  };
  vm.runInNewContext(implementation+'\nbindSharedDiscoverAppearance();',sandbox);
  return {dataset,primary,mobile,click:listener,nativeClick:sandbox.toggleSharedTheme,get stored(){return stored;},get writes(){return writes;}};
}

test('Discover and native controls toggle actual OS-default or saved appearance on the first click', () => {
  for (const {osDark, saved, expected} of [
    {osDark:true, saved:undefined, expected:'light'},
    {osDark:false, saved:undefined, expected:'dark'},
    {osDark:true, saved:'light', expected:'dark'},
    {osDark:false, saved:'dark', expected:'light'},
  ]) for (const discover of [true,false]) {
    const s=setup({osDark,saved,discover});
    const click=discover?s.click:s.nativeClick;
    assert.equal(typeof click,'function');
    if(discover) assert.equal(s.primary.attributes['aria-pressed'],String(expected!=='dark'));
    click();
    assert.equal(s.dataset.theme,expected,'first click changes the effective appearance');
    assert.equal(s.stored,expected,'stored choice matches visible choice');
    assert.equal(s.mobile.attributes['aria-pressed'],String(expected==='dark'));
    if(discover) assert.equal(s.primary.attributes['aria-pressed'],String(expected==='dark'));
    assert.equal(s.writes,1,'one click writes once');
    click();
    assert.equal(s.dataset.theme,expected==='dark'?'light':'dark','second click reverses the choice');
  }
});

test('Discover shell owns the action independently of catalog hydration, without duplicate handlers',()=>{
  assert.match(shared,/document\.addEventListener\('DOMContentLoaded', \(\) => \{[\s\S]*?const discoverThemeButton = bindSharedDiscoverAppearance\(\)/);
  assert.match(shared,/button\.addEventListener\('click', toggleSharedTheme\)/);
  assert.doesNotMatch(app,/\$\('theme-toggle'\)\.addEventListener/);
  assert.doesNotMatch(app,/localStorage\.getItem\('atlas\.theme'\)/,'late catalog hydration must not replace the explicit shell choice');
  assert.match(shared,/if \(existing && existing !== discoverThemeButton\)/,'legacy Games synchronization is retained without rebinding Discover');
  assert.ok(offline.includes(implementation),'offline embeds the same shared appearance behavior');
});

test('appearance remains functional with storage denied or prohibited on shared preview origins',()=>{
  for(const opts of [{allowStorage:false},{blockedStorage:true}]) {
    const s=setup({osDark:true,...opts}); s.click();
    assert.equal(s.dataset.theme,'light'); assert.equal(s.primary.attributes['aria-pressed'],'false');
    assert.equal(s.stored,undefined); assert.equal(s.writes,opts.allowStorage===false?0:1);
  }
});
