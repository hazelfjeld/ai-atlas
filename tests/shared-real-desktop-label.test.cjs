'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('the shared generated desktop rail has one real Explore label in every page family',()=>{
 const manifest=JSON.parse(read('terms/manifest.json'));
 const routes=['index.html','whats-new.html','about.html','research.html','playbooks.html','technologies.html','games.html','calculators.html','catalog-review.html','hardware-review.html','demo.html','terms/index.html','technology/index.html',...Object.values(manifest).map(x=>x.path),...fs.readdirSync('technology').filter(x=>/^TECH-.*\.html$/.test(x)).map(x=>'technology/'+x),'downloads/Atlas_Demo_Offline.html'];
 for(const path of routes){const html=read(path); const rail=html.match(/<nav class="(?:sidebar|site-chrome [^"]+)"[^>]*aria-label="AI Updates primary navigation">([\s\S]*?)<\/nav>/)?.[1];assert.ok(rail,path); assert.equal((rail.match(/<div class="nav-label">EXPLORE<\/div>/g)||[]).length,1,path); assert.match(rail,/<\/a><div class="nav-label">EXPLORE<\/div>(?:<div id="navigation">)?<div class="site-chrome__links">/,path);}
 const css=read('site-chrome.css'); assert.doesNotMatch(css,/\.site-chrome \.site-chrome__links::before/);assert.match(css,/:is\(\.app-shell > \.sidebar, \.site-chrome\) > \.nav-label\{/); assert.doesNotMatch(read('app.css'),/\.nav-label\{/);assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
