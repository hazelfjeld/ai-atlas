'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('HGGC is a scoped prerelease update of existing llama.cpp, not a new technology',()=>{
 const id='TECH-0148',p=read('publication.json'),rows=p.extensions.technologies.flatMap(x=>read(x.path)),o=read('content/technology-release-updates.json').updates,u=o[id][0];
 assert.equal(rows.filter(x=>x.id===id&&x.name==='llama.cpp').length,1);
 assert.ok(o['TECH-0288'][0].version.includes('v0.33.0rc3'));assert.ok(o['TECH-0006'][0].version.includes('5.6'));
 assert.match(u.compatibility,/CMake 3\.20/);assert.match(u.status_note,/prerelease/);assert.match(u.caveat,/No HGGC build, device run, benchmark/);
 const html=fs.readFileSync('technology/TECH-0148-llama-cpp.html','utf8');assert.ok(html.includes(u.version));assert.ok(html.includes(u.source_url));assert.ok(html.includes('First-party release notes'));
});
test('December 24 v5 preserves v4 and resolves only the HGGC profile proposal',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===4),b=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===5),old=read(a.path),next=D.validateEdition(read(b.path),b);
 assert.equal(hash(a.path),'d967864560607c359caa3e6f5a219f3012b3067b96b5506e36148d01e6ea12d0');assert.equal(hash(b.path),b.sha256);assert.equal(fs.statSync(b.path).size,b.bytes);
 for(const k of ['news','terms','corrections','site_changes'])assert.deepEqual(next[k],old[k]);for(const k of ['start','end','status','sources_checked','sources_failed'])assert.deepEqual(next.coverage[k],old.coverage[k]);assert.deepEqual(next.technologies.map(x=>x.id),['TECH-0148']);
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261224-llamacpp-hggc'),s=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,'f2252f5233a8b6e56eef47f753b9ca0906b3b1b630747a8f56bda76eb63df77b');assert.equal(r.source_batch_sha256,s.source_batch_sha256);assert.equal(r.source_batch_bytes,44627);assert.deepEqual(r.resolved_catalog_proposal_ids,['tech-proposal:llamacpp:hggc:b13685']);assert.ok(s.deferred_catalog_proposal_ids.includes('tech-proposal:llamacpp:hggc:b13685'));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes('tech-proposal:llamacpp:hggc:b13685')).length,1);
 assert.deepEqual(r.accepted_news_ids,[]);assert.equal(r.counts.technology_added,0);assert.equal(r.counts.technology_updated,1);if(!r.production_verified_at&&idx.editions.at(-1).path===b.path)assert.equal(idx.last_successful_publish_at,'2026-12-24T22:02:05Z');
});
