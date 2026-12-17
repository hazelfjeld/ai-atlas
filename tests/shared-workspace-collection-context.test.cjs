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

test('top-level native workspaces have one coverage shortcut before search at first paint',()=>{
 const routes=['whats-new.html','research.html','playbooks.html','games.html','catalog-review.html','hardware-review.html','technologies.html','demo.html'];
 const link='<a class="topbar-status" href="index.html#/sources"><span aria-hidden="true"></span>Curated collection</a>';
 for(const route of routes){
  const page=fs.readFileSync(route,'utf8'),start=page.indexOf('class="site-mobile-chrome__title"'),end=page.indexOf('</div>',start),header=page.slice(start,end);
  assert.equal((header.match(/class="topbar-status"/g)||[]).length,1,route);
  assert.ok(header.includes(link)&&header.indexOf(link)<header.indexOf('data-search-route'),route);
 }
 const discover=fs.readFileSync('index.html','utf8');assert.equal((discover.match(/class="topbar-status"/g)||[]).length,1);
 assert.ok(discover.includes('<a class="topbar-status" href="#/sources"><span aria-hidden="true"></span>Curated collection</a>'));
 // All generated detail pages now use the same native rendering contract.
});

test('reference landing pages have one native coverage shortcut before working search',()=>{
 for(const route of ['about.html','terms/index.html','technology/index.html']){
  const page=fs.readFileSync(route,'utf8'),prefix=route.includes('/')?'../':'',start=page.indexOf('class="site-mobile-chrome__title"'),end=page.indexOf('</div>',start),header=page.slice(start,end);
  const link='<a class="topbar-status" href="'+prefix+'index.html#/sources"><span aria-hidden="true"></span>Curated collection</a>';
  assert.equal((page.match(/class="topbar-status"/g)||[]).length,1,route);
  assert.ok(header.includes(link)&&header.indexOf(link)<header.indexOf('data-search-route'),route);
  assert.ok(header.includes('href="'+prefix+'terms/index.html" data-search-route="'+prefix+'index.html#/search"'),route);
 }
});

test('all generated detail pages render one native coverage shortcut before working search',()=>{
 const routes=['terms','technology'].flatMap(folder=>fs.readdirSync(folder).filter(file=>file.endsWith('.html')&&file!=='index.html').map(file=>folder+'/'+file));
 assert.ok(routes.length>1600);
 for(const route of routes){
  const page=fs.readFileSync(route,'utf8'),start=page.indexOf('class="site-mobile-chrome__title"'),end=page.indexOf('</div>',start),header=page.slice(start,end);
  const link='<a class="topbar-status" href="../index.html#/sources"><span aria-hidden="true"></span>Curated collection</a>';
  assert.equal((page.match(/class="topbar-status"/g)||[]).length,1,route);
  assert.ok(header.includes(link)&&header.indexOf(link)<header.indexOf('data-search-route'),route);
  assert.ok(header.includes('href="../terms/index.html" data-search-route="../index.html#/search"'),route);
 }
});
