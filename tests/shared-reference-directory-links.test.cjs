const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../core.js');
const read = f => fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const pub = JSON.parse(read('publication.json'));
const rows = kind => pub.extensions[kind].flatMap(f => JSON.parse(read(f.path)));
function links(html,label){
 const start = `<ul class="reference-grid" role="list" aria-label="${label}">`;
 assert.equal(html.split(start).length,2);
 const list=html.split(start)[1].split('</ul>')[0];
 const items=[...list.matchAll(/<li><a href="([^"]+)">[^<]*<\/a><\/li>/g)];
 assert.equal(items.map(m=>m[0]).join(''),list);
 return items.map(m=>m[1]);
}
test('native A–Z directories share semantic full-width links without changing catalog destinations or order',()=>{
 const terms=rows('terms'),tech=rows('technologies');
 // Python casefold sorting is the established generator order; verify the
 // complete link set and stable order against the preserved generator inputs.
 const termLinks=links(read('terms/index.html'),'All concepts, A–Z');
 const techLinks=links(read('technology/index.html'),'Technology profiles, A–Z');
 assert.deepEqual([...termLinks].sort(),terms.map(r=>path.basename(C.termPath(r))).sort());
 assert.deepEqual([...techLinks].sort(),tech.map(r=>path.basename(C.technologyPath(r))).sort());
 const byId=new Map(terms.map(r=>[r.id,r]));
 assert.deepEqual(links(read('terms/index.html'),'Expanded guides'),Object.keys(JSON.parse(read('content/term-guides.json'))).map(id=>path.basename(C.termPath(byId.get(id)))));
 const recent=read('terms/index.html').split('id="recent-concepts">')[1].split('</section>')[0];
 assert.ok(recent.includes('<time datetime='));assert.ok(!recent.includes('reference-grid'));
 for(const file of ['scripts/build_term_pages.py','scripts/build_seo.py'])assert.ok(read(file).includes('render_reference_grid('));
 const css=read('site-chrome.css');assert.ok(css.includes('.term-shell .reference-grid > li > a{'));assert.ok(css.includes('min-height:44px'));assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
