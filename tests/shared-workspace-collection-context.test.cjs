'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync('site-theme.js','utf8'),css=fs.readFileSync('site-chrome.css','utf8');
const code=js.split('/* atlas-workspace-collection-context:begin */')[1].split('document.addEventListener')[0];
function render(href,existing=false,hasSearch=true){
 const added=[],search={before(node){added.push(node);}},header={querySelector(selector){return selector.includes('topbar-status')?(existing||added[0]):(hasSearch?search:null);}},source={getAttribute(){return href;}};
 const document={createElement(tag){return {tag,attributes:{},setAttribute(k,v){this.attributes[k]=v;},append(...children){this.children=children;}};}};
 vm.runInNewContext(code+'\nensureWorkspaceCollectionLink(header,source);ensureWorkspaceCollectionLink(header,source);',{document,header,source});return added;
}
test('native workspace context reuses the existing safe coverage destination once, before working search',()=>{
 for(const href of ['index.html#/sources','../index.html#/sources']){const rows=render(href);assert.equal(rows.length,1);assert.equal(rows[0].attributes.href,href);assert.equal(rows[0].children[1],'Curated collection');assert.equal(rows[0].children[0].attributes['aria-hidden'],'true');}
 assert.equal(render('https://evil.example').length,0);assert.equal(render('index.html#/sources',true).length,0);assert.equal(render('index.html#/sources',false,false).length,0);
});
test('one header context style preserves narrow layout and embeds in offline',()=>{
 const style=css.split('/* atlas-workspace-collection-context:begin */')[1].split('/* atlas-workspace-collection-context:end */')[0];assert.match(style,/:is\(\.app-shell \.topbar,\.site-mobile-chrome\) > \.topbar-status\{\s*display:none/);assert.match(style,/@media \(min-width:1201px\)/);assert.match(style,/focus-visible/);const offline=fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8');assert.ok(offline.includes(css));assert.ok(offline.includes(js));
});
