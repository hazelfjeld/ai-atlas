const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const D=require('../daily-core.js');
test('December 3 immutable edition preserves source dates and pending catalog review',()=>{
 const index=D.validateIndex(JSON.parse(fs.readFileSync('data/daily/index.json','utf8')));
 const entry=index.editions.find(e=>e.date==='2026-12-03'&&e.revision===1);
 assert.ok(entry);
 const bytes=fs.readFileSync(entry.path);
 assert.equal(bytes.length,entry.bytes);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 const e=D.validateEdition(JSON.parse(bytes),entry);
 assert.deepEqual([e.news.length,e.technologies.length,e.terms.length,e.corrections.length],[13,0,0,0]);
 assert.equal(e.news.filter(n=>n.publication_date==='2026-12-03').length,7);
 assert.equal(e.news.filter(n=>n.submission_date).length,6);
 assert.equal(e.news.find(n=>n.id.includes('lebox')).submission_date,'2026-11-11');
 assert.match(e.news.find(n=>n.id.includes('lebox')).caveat,/Design only/);
 const ledger=JSON.parse(fs.readFileSync('data/daily/published-batches.json','utf8'));
 const r=ledger.receipts.find(r=>r.batch_id==='atlas-daily-20261203-141455z-source-review-a');
 assert.equal(r.source_batch_sha256,'1eb8af047f512c7b36c0760083219688a68a5ae1e602afc6cfad801a7334270f');
 assert.deepEqual(r.accepted_news_ids,e.news.map(n=>n.id));
 assert.equal(r.deferred_catalog_proposal_ids.length,5);
 assert.equal(e.coverage.status,'partial');
 const latestVerified=[...ledger.receipts].reverse().find(r=>r.production_verified_at);
 assert.equal(index.last_successful_publish_at,latestVerified.production_verified_at);
 // The native preview must advertise only production-certified editions.
 // Pending immutable editions remain discoverable in the canonical register.
 const html=fs.readFileSync('whats-new.html','utf8');
 const block=html.match(/<section class="site-static-fallback" id="scriptfree-daily-archive"[\s\S]*?<\/section>/);
 assert.ok(block,'Native archive fallback exists');
 assert.ok(block[0].includes('href="data/daily/index.json"'));
 const paths=[...block[0].matchAll(/<a href="(data\/daily\/editions\/[^"]+)"/g)].map(m=>m[1]);
 const verified=new Set(ledger.receipts.filter(row=>row.production_verified_at&&row.publication_outcome.endsWith('_verified')).map(row=>'data/daily/editions/'+row.publication_edition+'.json'));
 const newestByDate=new Map();
 for(const item of index.editions.filter(item=>verified.has(item.path))){
  const old=newestByDate.get(item.date);
  if(!old||item.revision>old.revision)newestByDate.set(item.date,item);
 }
 const expected=[...newestByDate.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(item=>item.path);
 const newsEdition=[...index.editions].filter(item=>verified.has(item.path))
  .sort((a,b)=>b.date.localeCompare(a.date)||b.revision-a.revision)
  .find(item=>JSON.parse(fs.readFileSync(item.path,'utf8')).news.length);
 const recovery=newsEdition&&!expected.includes(newsEdition.path)?[newsEdition.path]:[];
 const shortcuts=block[0].match(/<div class="site-static-fallback__links">([\s\S]*?)<\/div>/);
 assert.ok(shortcuts,'Native date shortcuts remain present');
 assert.deepEqual([...shortcuts[1].matchAll(/<a href="(data\/daily\/editions\/[^"]+)"/g)].map(m=>m[1]),expected,
  'Native fallback keeps the three newest certified dates');
 assert.deepEqual(paths,[...recovery,...expected],
  'Only a separate certified news-bearing edition may precede the date shortcuts');
 if(!r.production_verified_at)assert.ok(!paths.includes(entry.path),'Pending edition must not displace certified links');
 if(r.production_verified_at&&index.editions.at(-1).path===entry.path){
  assert.equal(r.production_verified_revision,entry.revision);
  assert.ok(paths.includes(entry.path));
  assert.ok(block[0].includes('data-edition-date="'+entry.date+'"'));
  assert.ok(block[0].includes('13 reports total'));
  for(const item of e.news.slice(0,3))assert.ok(block[0].includes('href="'+item.source_url+'"'));
 }
});
