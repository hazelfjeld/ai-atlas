'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const script = read('site-theme.js');
const pages = ['whats-new.html','research.html','playbooks.html','games.html','about.html','demo.html','technologies.html','catalog-review.html','hardware-review.html'];
test('every native page has one actual script-free browse route and a separate enhanced search route',()=>{
 const native = [...pages];
 for(const dir of ['terms','technology']) for(const f of fs.readdirSync(path.join(root,dir))) if(f.endsWith('.html')) native.push(dir+'/'+f);
 const p=JSON.parse(read('publication.json')).published_counts;
 assert.equal(native.length,pages.length+p.terms+p.technologies+2);
 for(const page of native){
  const prefix=page.includes('/')?'../':'';
  const links=[...read(page).matchAll(/<a class="[^"]*site-mobile-chrome__search[^"]*"[^>]*>[\s\S]*?<\/a>/g)];
  assert.equal(links.length,1,page);
  assert.ok(links[0][0].includes('href="'+prefix+'terms/index.html" data-search-route="'+prefix+'index.html#/search"'),page);
  assert.ok(links[0][0].includes('aria-label="Browse concept encyclopedia; interactive search requires JavaScript"'),page);
  assert.match(links[0][0],/Browse concepts ↗/);
  assert.ok(fs.existsSync(path.resolve(root,path.dirname(page),prefix+'terms/index.html')),page);
 }
});
const hydration=script.slice(script.indexOf('/* One field contract for the Discover form'),script.indexOf('\nfunction rememberSearchFocus()'));
function hydrate(route,{focus=true,visible=true}={}){
 let callback,replacement,active,focusOptions;
 const link={dataset:{searchRoute:route},className:'site-mobile-chrome__search',getAttribute:()=> 'terms/index.html',querySelector:()=>null,replaceWith(form){replacement=form;active=null;}};
 const other={};active=focus?link:other;
 if(!focus)link.replaceWith=form=>{replacement=form;};
 const document={get activeElement(){return active;},addEventListener(_,cb){callback=cb;},querySelector(selector){assert.equal(selector,'#global-search');return null;},querySelectorAll:()=>[link],createElement(tag){return{tag,dataset:{},children:[],classList:{add(){}},setAttribute(){},append(...c){this.children.push(...c);},getClientRects(){return visible?[1]:[];},focus(opts){active=this;focusOptions=opts;}};}};
 vm.runInNewContext(hydration,{document});callback();
 return {replacement,active,other,focusOptions};
}
test('hydration retains explicit search destination and focused input without stealing focus',()=>{
 for(const route of ['index.html#/search','../index.html#/search']){
  const a=hydrate(route);const field=a.replacement.children.find(e=>e.tag==='input');
  assert.equal(a.replacement.dataset.searchRoute,route);assert.equal(field.placeholder,'Search');assert.equal(a.active,field);assert.equal(a.focusOptions.preventScroll,true);
  const b=hydrate(route,{focus:false});assert.equal(b.active,b.other);
  const c=hydrate(route,{visible:false});assert.equal(c.active,null);
 }
});
const early=script.slice(script.indexOf('// A tap or keyboard activation'),script.indexOf('// The shared drawer owns deliberate'));
function activate(route,opts={}){
 let cb,remembered=0,destination,prevented=0;
 const document={addEventListener(_,f){cb=f;}};
 const link={dataset:{searchRoute:route},target:opts.target};
 vm.runInNewContext(early,{document,normalizeResearchEarlyLink(){},dismissSharedHashDrawer(){},rememberSearchFocus(){remembered++;},window:{location:{assign(v){destination=v;}}}});
 cb({button:0,target:{closest:()=>link},preventDefault(){prevented++;},...opts});return{remembered,destination,prevented};
}
test('early ordinary activation searches; modified activations and invalid routes retain native navigation',()=>{
 for(const route of ['index.html#/search','../index.html#/search']){
  assert.deepEqual(activate(route),{remembered:1,destination:route,prevented:1});
  for(const modifier of ['ctrlKey','metaKey','shiftKey','altKey'])assert.deepEqual(activate(route,{[modifier]:true}),{remembered:0,destination:undefined,prevented:0});
  assert.deepEqual(activate(route,{target:{closest:()=>({dataset:{searchRoute:route},target:'_blank'})}}),{remembered:0,destination:undefined,prevented:0});
 }
 assert.deepEqual(activate('https://example.org/'),{remembered:0,destination:undefined,prevented:0});
});
test('offline shares exact enhanced behavior and fallback style',()=>{
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(script));
 const css=read('site-chrome.css');
 const rule=css.split('/* atlas-shared-scriptfree-browse:begin */')[1].split('/* atlas-shared-scriptfree-browse:end */')[0];
 assert.match(rule,/\.app-shell \.topbar > noscript > a\.nojs-catalog-link,\s*a\.site-mobile-chrome__search\[data-search-route\]/);
 assert.match(rule,/text-align:center;\s*justify-content:center/);
 assert.match(rule,/font-size:13px;font-weight:400;line-height:1\.4/);
 assert.match(rule,/a\.site-mobile-chrome__search\[data-search-route\] > \.site-mobile-chrome__search-icon\{display:none\}/);
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
