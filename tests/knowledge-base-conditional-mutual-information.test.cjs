const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('conditional mutual information has unique aliases, source-backed guide, preserved previous edition and stable catalog links',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),r=rows.find(x=>x.id==='MLD-1385');assert.ok(r);
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 const core=require('../core.js'); for(const q of [r.term,...r.aliases])assert.equal(rows.filter(t=>core.matches(t,q)).sort((a,b)=>core.relevance(b,q)-core.relevance(a,q))[0].id,r.id);
 const guide=read('content/term-guides.json')[r.id],manifest=read('terms/manifest.json');assert.ok(guide.sections.length>=6);assert.match(guide.sections.map(x=>x[1]).join(' '),/I\(X;Y\|Z\)=1 bit/);assert.match(guide.sections.map(x=>x[1]).join(' '),/does not establish causality/);
 assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));for(const id of r.related_ids)assert.ok(fs.readFileSync(manifest[id].path,'utf8').includes('MLD-1385-conditional-mutual-information.html'));
 assert.match(fs.readFileSync(manifest[r.id].path,'utf8'),/2612\.29411/);assert.match(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8'),/MLD-1385/);
 const index=read('data/daily/index.json'),entry=index.editions.find(x=>x.date==='2026-12-20'&&x.revision===7),ed=read(entry.path),previous=read('data/daily/editions/2026-12-20-v6.json');assert.equal(digest(entry.path),entry.sha256);assert.equal(fs.statSync(entry.path).size,entry.bytes);assert.deepEqual(ed.news,previous.news);assert.deepEqual(ed.coverage,previous.coverage);assert.deepEqual(ed.terms.slice(0,-1),previous.terms);assert.equal(ed.terms.at(-1).id,r.id);assert.equal(digest('data/daily/editions/2026-12-20-v6.json'),'bd575684777cff2d21db8a79c0139e8494dad371459ce97b7be47e7a4e97c289');
 const receipts=read('data/daily/published-batches.json').receipts,matched=receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:conditional-mutual-information'));assert.equal(matched.length,1);assert.equal(matched[0].source_batch_sha256,'95e331ee5cb8044ecc0baaf34ff85765559bf9186bb0eba3be52b774f0e1ce2f');assert.equal(matched[0].counts.news_published,0);
});
