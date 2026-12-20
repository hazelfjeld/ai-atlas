const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('ASR context biasing is unique, searchable, source linked and independently archived',()=>{
 const p=read('publication.json'), rows=p.extensions.terms.flatMap(f=>read(f.path)), r=rows.find(x=>x.id==='MLD-1377');
 assert.ok(r);
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 assert.ok(r.related_ids.every(id=>rows.some(x=>x.id===id)));
 assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));
 assert.ok(read('content/term-guides.json')['MLD-1377'].sections.length>=5);
 const html=fs.readFileSync('terms/MLD-1377-asr-context-biasing.html','utf8');assert.match(html,/ASR context biasing/);assert.match(html,/0\.9/);
 const e=read('data/daily/index.json').editions.find(x=>x.date==='2026-12-18'&&x.revision===1);
 assert.equal(digest(e.path),e.sha256);assert.equal(fs.statSync(e.path).size,e.bytes);
 assert.equal(read(e.path).news.length,0);assert.ok(read(e.path).terms.some(x=>x.id==='MLD-1377'));
 assert.equal(digest('data/daily/editions/2026-12-17-v8.json'),'732c1895bd0145326e41548fedcb5a6f4fdc818c376b167cc51675aa33996986');
});

 test('ASR catalog receipt preserves verified deployment evidence and script-free discovery',()=>{
 const ledger=read('data/daily/published-batches.json');
 const r=ledger.receipts.find(x=>x.batch_id==='catalog-publication-20261218-asr-context-biasing');
 assert.equal(r.publication_outcome,'cloudflare_http_browser_and_githack_verified');
 assert.equal(r.production_commit,'8510b950450815507872d19c41427ef9ed4c2ae4');
 assert.equal(r.production_workflow_run_id,50244968896);
 assert.equal(r.githack_workflow_run_id,50244968860);
 assert.equal(r.publication_history.at(-1).status,r.publication_outcome);
 assert.equal(r.last_verified_public_url,'https://aiupdates.app/whats-new.html?date=2026-12-18&revision=1');
 assert.ok(read('data/daily/index.json').editions.some(e=>e.path==='data/daily/editions/2026-12-18-v1.json'));
});
