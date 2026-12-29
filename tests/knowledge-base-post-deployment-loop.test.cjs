const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=require('../core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('Post-deployment model improvement loop is a unique, searchable, linked concept',()=>{
 const id='MLD-1439',p=read('publication.json'),all=p.extensions.terms.flatMap(f=>read(f.path)),r=all.find(t=>t.id===id),m=read('terms/manifest.json');
 assert.equal(all.length,p.published_counts.terms);assert.ok(r);
 for(const a of [r.term,...r.aliases]){assert.ok(C.matches(r,a));assert.equal(all.filter(t=>[t.term,...t.aliases].some(x=>C.normalize(x)===C.normalize(a))).length,1);}
 assert.equal(p.catalog_additions.terms.find(x=>x.id===id).source_proposal_id,'term-proposal:post-deployment-model-feedback-loop:2026-11-15');
 const h=fs.readFileSync(m[id].path,'utf8');
 assert.match(h,/independent evaluation sets/);assert.match(h,/rollback/);assert.match(h,/synthetic data/);
 for(const other of r.related_ids){assert.ok(h.includes(m[other].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[other].path,'utf8').includes(m[id].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));assert.ok(fs.readFileSync('terms/index.html','utf8').includes(m[id].path.split('/').at(-1)));
});
