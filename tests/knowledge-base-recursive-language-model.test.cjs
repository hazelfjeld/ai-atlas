const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('recursive language model has unique aliases, source-backed guide, preserved previous edition and stable catalog links',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),r=rows.find(x=>x.id==='MLD-1384');assert.ok(r);
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 const guide=read('content/term-guides.json')[r.id],manifest=read('terms/manifest.json');assert.ok(guide.sections.length>=6);assert.match(guide.sections.map(x=>x[1]).join(' '),/20,000 input tokens/);assert.match(guide.sections.map(x=>x[1]).join(' '),/finite context window/);
 assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));for(const id of r.related_ids)assert.ok(fs.readFileSync(manifest[id].path,'utf8').includes('MLD-1384-recursive-language-model.html'));
 assert.match(fs.readFileSync(manifest[r.id].path,'utf8'),/2512\.24601/);assert.match(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8'),/MLD-1384/);
 const index=read('data/daily/index.json'),entry=index.editions.find(x=>x.date==='2026-12-20'&&x.revision===6),ed=read(entry.path),previous=read('data/daily/editions/2026-12-20-v5.json');assert.equal(digest(entry.path),entry.sha256);assert.equal(fs.statSync(entry.path).size,entry.bytes);assert.deepEqual(ed.news,previous.news);assert.deepEqual(ed.coverage,previous.coverage);assert.deepEqual(ed.terms.slice(0,-1),previous.terms);assert.equal(ed.terms.at(-1).id,r.id);assert.equal(digest('data/daily/editions/2026-12-20-v5.json'),'e9aab0c7871cb3edf77dcebcd40de94710bf9a1f0c24a171a3a8cb3647f2e335');
 const receipts=read('data/daily/published-batches.json').receipts,matched=receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:recursive-language-model'));assert.equal(matched.length,1);assert.equal(matched[0].source_batch_sha256,'95e331ee5cb8044ecc0baaf34ff85765559bf9186bb0eba3be52b774f0e1ce2f');assert.equal(matched[0].counts.news_published,0);
});
