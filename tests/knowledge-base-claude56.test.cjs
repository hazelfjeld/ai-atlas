'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Claude 5.6 updates exactly one existing profile and preserves immutable source receipts',()=>{
 const id='TECH-0006',proposal='tech-proposal:anthropic-claude-api:5.6:2026-12-21',manifest=read('publication.json'),rows=manifest.extensions.technologies.flatMap(f=>read(f.path));
 assert.equal(rows.filter(r=>r.id===id).length,1);
 const overlay=read('content/technology-release-updates.json').updates,u=overlay[id][0];
 assert.equal(overlay['TECH-0288'][0].version,'v0.33.0rc3 (tag; GitHub release title v0.33.0)');
 assert.match(u.compatibility,/validate JSON against your schema/);assert.match(u.status_note,/Opus \$4\/\$20; Sonnet \$2\/\$10/);
 const page=fs.readFileSync('technology/TECH-0006-anthropic-claude-api.html','utf8');assert.ok(page.includes(u.version));assert.ok(page.includes(u.source_url));
 const idx=read('data/daily/index.json'),entry=idx.editions.find(e=>e.date==='2026-12-23'&&e.revision===1),edition=D.validateEdition(read(entry.path),entry);
 assert.equal(digest(entry.path),entry.sha256);assert.equal(fs.statSync(entry.path).size,entry.bytes);assert.deepEqual(edition.technologies.map(x=>x.id),[id]);assert.deepEqual(edition.news,[]);assert.match(edition.coverage.note,/No news collection was performed/);
 assert.equal(digest('data/daily/editions/2026-12-22-v6.json'),'b66fe789af0c8612a4abc5ccf93da54591ea3576a01d22fd1831cb3c22a38962');
 const ledger=read('data/daily/published-batches.json').receipts,matches=ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal));assert.equal(matches.length,1);const receipt=matches[0],source=ledger.find(x=>x.batch_id===receipt.source_batch_id);assert.equal(receipt.source_batch_sha256,source.source_batch_sha256);assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(receipt.counts.technology_added,0);assert.equal(receipt.counts.technology_updated,1);assert.deepEqual(receipt.accepted_news_ids,[]);
 if(!receipt.production_verified_at&&idx.editions.at(-1).path===entry.path)assert.equal(idx.last_successful_publish_at,'2026-12-23T04:21:52Z');
});
