const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('WebGPU browser inference has unique aliases, connected sources, verified archive history and offline coverage',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),r=rows.find(x=>x.id==='MLD-1383');assert.ok(r);
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 const guide=read('content/term-guides.json')[r.id],manifest=read('terms/manifest.json');assert.ok(guide.sections.length>=6);assert.match(guide.sections.map(x=>x[1]).join(' '),/80 seconds/);assert.match(guide.sections.map(x=>x[1]).join(' '),/not a privacy guarantee/);
 assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));for(const id of r.related_ids)assert.ok(fs.readFileSync(manifest[id].path,'utf8').includes('MLD-1383-webgpu-browser-inference.html'));
 assert.match(fs.readFileSync(manifest[r.id].path,'utf8'),/ONNX Runtime/);assert.match(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8'),/MLD-1383/);
 const index=read('data/daily/index.json'),entry=index.editions.find(x=>x.date==='2026-12-20'&&x.revision===5),ed=read(entry.path),previous=read('data/daily/editions/2026-12-20-v4.json');assert.equal(digest(entry.path),entry.sha256);assert.equal(fs.statSync(entry.path).size,entry.bytes);assert.deepEqual(ed.news,previous.news);assert.deepEqual(ed.coverage,previous.coverage);assert.deepEqual(ed.terms.slice(0,-1),previous.terms);assert.equal(ed.terms.at(-1).id,r.id);assert.equal(digest('data/daily/editions/2026-12-20-v4.json'),'971932ac151c716ec90de2146da993d353d61dea0deffa4a1dbd6fe287920978');
 const receipts=read('data/daily/published-batches.json').receipts,matched=receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:webgpu-browser-inference:2026-11-11'));assert.equal(matched.length,1);assert.equal(matched[0].source_batch_sha256,'806048d784dc1047c9acab156c5a081c564e74d4e6fd2861f11e501c6ef4420b');assert.equal(matched[0].counts.news_published,0);if(matched[0].publication_outcome==='pending_production_verification'&&index.editions.at(-1).path===entry.path)assert.equal(index.last_successful_publish_at,receipts.find(x=>x.batch_id==='atlas-daily-20261220-143641z-catchup-a').production_verified_at);
});
