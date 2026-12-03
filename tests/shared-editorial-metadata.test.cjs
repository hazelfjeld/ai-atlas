const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('Editorial status pills share wrap-safe geometry without replacing warning colors',()=>{
 const css=read('site-chrome.css');
 const block=css.split('/* atlas-shared-editorial-metadata:begin */')[1]?.split('/* atlas-shared-editorial-metadata:end */')[0];
 assert.ok(block);
 const selectors=block.slice(block.indexOf('.app-shell span.pill')).split('{')[0].split(',').map(s=>s.trim());
 assert.deepEqual(selectors,['.app-shell span.pill','.shell:has(> .site-chrome.research-site-chrome) span.pill','.playbook-shell .playbook span.pill','#edition-content .item > .tags:first-child > span.atlas-status']);
 const geometry=block.split('{')[1].split('}')[0];
 for(const v of ['max-width:100%','min-width:0','font-size:11px','border-radius:4px','white-space:normal','overflow-wrap:anywhere'])assert.ok(geometry.includes(v),v);
 assert.doesNotMatch(geometry,/background:|color:/);
 assert.ok(read('app.css').includes('.pill.warning{background:var(--orange-soft);color:var(--orange)}'));
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes('<style>'+css+'</style>'));
});
test('Archive evidence, release and timing remain status labels; categories remain topics',()=>{
 const source=read('whats-new.js');
 assert.ok(source.includes("review.classList.add('atlas-status','atlas-status--evidence')"));
 assert.ok(source.includes('review.title=item.review_status'));
 assert.ok(source.includes("element('span',item.release_status,'tag atlas-status')"));
 assert.ok(source.includes("element('span',timing,'tag atlas-status')"));
 assert.ok(source.includes("element('span',item.category,'tag atlas-topic')"));
 assert.ok(source.includes('new Option(C.displayReviewStatus(s),s)'));
 assert.ok(source.includes("element('span',C.displayReviewStatus(item.review_status),'tag')"));
});
