'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('desktop Discover and native search or browse entry share the same 44px frame',()=>{
 const css=read('site-chrome.css'), block=css.split('/* atlas-unified-desktop-workspace-bar:begin */')[1].split('/* atlas-unified-desktop-workspace-bar:end */')[0];
 assert.match(block,/:is\(\.app-shell \.topbar \.global-search,\s*body:has\(\.site-chrome\) \.site-mobile-chrome__search\)\{\s*box-sizing:border-box;\s*min-height:44px;/);
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
 for(const p of ['whats-new.html','research.html','playbooks.html','games.html','terms/index.html','technology/index.html','terms/MLD-1373-weight-space-sampling.html']){
  assert.match(read(p),/href="(?:\.\.\/)?terms\/index\.html" data-search-route="(?:\.\.\/)?index\.html#\/search"/,p+' preserves functional native browse and search route');
 }
});
