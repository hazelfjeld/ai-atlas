'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const h=fs.readFileSync('whats-new.html','utf8'),r=fs.readFileSync('research.html','utf8'),c=fs.readFileSync('site-chrome.css','utf8'),j=fs.readFileSync('checkpoint.js','utf8');
const manifest=JSON.parse(fs.readFileSync('data/daily/index.json','utf8'));
const receipts=JSON.parse(fs.readFileSync('data/daily/published-batches.json','utf8')).receipts;
const certified=receipts.filter(r=>r.production_verified_at&&r.publication_outcome.endsWith('_verified'));
// Catalog-only editions belong in the dated shortcuts, but cannot replace
// the last verified news-bearing edition as the native headline source.
const certifiedPaths=new Set(certified.map(r=>'data/daily/editions/'+r.publication_edition+'.json'));
const ordered=manifest.editions.filter(x=>certifiedPaths.has(x.path))
 .sort((a,b)=>b.date.localeCompare(a.date)||b.revision-a.revision);
const entry=ordered.find(x=>{
 const bytes=fs.readFileSync(x.path);
 assert.equal(bytes.length,x.bytes);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),x.sha256);
 return JSON.parse(bytes).news.length>0;
});
assert.ok(entry,'A certified news-bearing edition must be available');
const raw=fs.readFileSync(entry.path),edition=JSON.parse(raw.toString('utf8'));
const papers=JSON.parse(fs.readFileSync('data/papers-01.json','utf8'));
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
// Match the generator's narrowly qualified introduced-bill exception, not
// arbitrary publisher_checked_* labels. Preserve the official source and caveat.
const acceptedIds=new Set(certified.flatMap(r=>r.accepted_news_ids||[]));
const previewReviewed=(row,ids=acceptedIds)=>row.review_status.startsWith('publisher_reviewed_')||
 (row.review_status==='primary_source_checked'&&ids.has(row.id))||
 (row.review_status==='publisher_checked_introduced_bill_not_law'&&
  row.source_url.startsWith('https://www.govinfo.gov/content/pkg/BILLS-')&&
  row.caveat.toLowerCase().includes('not enacted law'));
test('native preview accepts only source-qualified legislative exceptions',()=>{
 const bill={review_status:'publisher_checked_introduced_bill_not_law',
  source_url:'https://www.govinfo.gov/content/pkg/BILLS-example/html/example.htm',
  caveat:'Introduced bill, not enacted law.'};
 assert.ok(previewReviewed(bill));
 assert.ok(previewReviewed({review_status:'publisher_reviewed_primary_source'}));
 assert.equal(previewReviewed({...bill,source_url:'https://example.com/bill'}),false);
 assert.equal(previewReviewed({...bill,caveat:'Proposed requirements'}),false);
 assert.equal(previewReviewed({...bill,review_status:'publisher_checked_unresolved'}),false);
 assert.equal(previewReviewed({...bill,review_status:'pending'}),false);
});
test('checked source labels need matching production-certified acceptance',()=>{
 const story={id:'checked-story',review_status:'primary_source_checked'};
 assert.equal(previewReviewed(story,new Set()),false);
 assert.equal(previewReviewed(story,new Set(['other-story'])),false);
 assert.equal(previewReviewed(story,new Set(['checked-story'])),true);
 assert.equal(previewReviewed({...story,review_status:'pending'},new Set(['checked-story'])),false);
});
test('script-free news headlines come from a verified immutable edition',()=>{
 assert.equal(raw.length,entry.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),entry.sha256);
 const html=h.slice(h.indexOf('<section class="site-static-fallback" id="scriptfree-daily-archive"'),h.indexOf('<p class="status" id="edition-status"'));
 assert.ok(html.includes('data-edition-date="'+edition.edition_date+'"'));
 assert.ok(html.indexOf('site-static-fallback__stories')<html.indexOf('Browse immutable editions'));
 const preview=html.match(/<ol class="site-static-fallback__stories"[^>]*>([\s\S]*?)<\/ol>/);
 assert.ok(preview,'Native news preview must contain the reviewed cards');
 const cards=[...preview[1].matchAll(/<li><article>([\s\S]*?)<\/article><\/li>/g)].map(x=>x[1]);
 const rows=edition.news.slice(0,3);
 assert.equal(cards.length,rows.length);
 for(const [i,row] of rows.entries()){
  const card=cards[i];
  assert.ok(previewReviewed(row),'Native preview must preserve qualified review evidence: '+row.id);
  assert.ok(card.includes('<a href="'+esc(row.source_url)+'" rel="noopener noreferrer">'+esc(row.title)+'</a>'));
  assert.ok(card.includes('<p>'+esc(row.summary)+'</p>'));
  const sourceDate=row.publication_date===null?'unreported':row.publication_date;
  assert.ok(card.includes('<small>Source published '+esc(sourceDate)+' · '+esc(row.caveat)+'</small>'),
   'Native preview must preserve the record’s source date (including unreported dates) and caveat: '+row.id);
 }
 const certifiedPaths=new Set(certified.map(r=>'data/daily/editions/'+r.publication_edition+'.json'));
 const newestByDate=new Map();
 for(const item of manifest.editions.filter(x=>certifiedPaths.has(x.path))){
  const old=newestByDate.get(item.date);
  if(!old||item.revision>old.revision)newestByDate.set(item.date,item);
 }
 const expected=[...newestByDate.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3);
 for(const item of expected)assert.ok(html.includes('href="'+item.path+'"'));
 assert.equal(expected.length,3,'Three certified native archive links remain available');
 assert.ok(html.includes('href="data/daily/index.json"'));
 assert.match(h,/html\.atlas-daily-ready #scriptfree-daily-archive\{display:none!important\}/);
});
test('catalog-only certified editions keep native news and archive shortcuts independent',()=>{
 const newest=ordered[0];
 const data=JSON.parse(fs.readFileSync(newest.path,'utf8'));
 if(data.news.length===0){
  assert.notEqual(entry.path,newest.path);
  assert.ok(edition.news.length>0);
  assert.ok(h.includes('href="'+newest.path+'"'));
  // A catalog-only revision may share a calendar date with an earlier news revision.
  assert.ok(h.includes('data-edition-date="'+edition.edition_date+'"'));
  if(newest.date!==edition.edition_date)assert.ok(!h.includes('data-edition-date="'+newest.date+'"'));
 }
});
test('research shares native cards and preserves script-free source/archive links',()=>{
 const start=r.indexOf('<section class="site-static-fallback" id="scriptfree-research-catalog"');
 assert.ok(start>=0,'Research must expose reviewed cards outside noscript');
 const end=r.indexOf('</section>',start);
 assert.ok(end>start,'Research fallback has a closing section');
 const html=r.slice(start,end+'</section>'.length);
 assert.ok(html.startsWith('<section class="site-static-fallback"'));
 assert.ok(!r.includes('<noscript><section class="site-static-fallback"'));
 assert.match(r,/html\.atlas-research-ready #scriptfree-research-catalog\{display:none!important\}/);
 assert.match(j,/manifest = m;[^\n]*route\(\);[\s\S]*?document\.documentElement\.classList\.add\('atlas-research-ready'\);/);
 assert.ok(j.indexOf("classList.add('atlas-research-ready')") < j.indexOf('} catch (error)'));
 assert.ok(j.indexOf("classList.add('atlas-research-ready')") > j.indexOf('route();'));
 assert.ok(html.includes('data-catalog-date="2026-11-01"'));
 assert.ok(html.indexOf('site-static-fallback__stories')<html.indexOf('Browse the full research catalog'));
 for(const row of papers.slice(0,3)){
  assert.equal(row.review_status,'Abstract reviewed');
  assert.ok(html.includes('<a href="'+esc(row.source_url)+'" rel="noopener noreferrer">'+esc(row.title)+'</a>'));
  assert.ok(html.includes(esc(row.summary)));
 }
 for(const path of ['data/papers-01.json','data/papers-06.json','data/alerts-02.json','publication.json'])
  assert.ok(html.includes('href="'+path+'"'));
 assert.match(c,/\.site-static-fallback__stories\{list-style:none/);
 assert.match(c,/@media\(max-width:650px\)\{\.site-static-fallback__stories/);
 assert.ok(h.includes('class="site-static-fallback__stories"'));
});

// The Discover daily card already uses a neutral loading message. The archive
// must not claim no editions were ever published during a cold load, before
// its SHA-256-backed reader has validated the newest published edition.
test('pending archive controls use neutral initial copy across Discover and the daily page',()=>{
 const discover=fs.readFileSync('index.html','utf8');
 assert.ok(manifest.editions.length>0,'there are already immutable archived editions');
 assert.match(discover,/Open the edition archive for publication status/);
 assert.match(h,/<select id="edition-select"[^>]*disabled><option value="">Checking published editions…<\/option><\/select>/);
 assert.match(h,/Last successful publication: <b>checking archive<\/b>/);
 assert.match(h,/Collection status: <b>checking sources<\/b>/);
 assert.doesNotMatch(h,/Awaiting first edition|Last successful publication: <b>none yet<\/b>/);
 assert.match(h,/<div id="edition-content" aria-busy="true">/);
 assert.match(h,/<section class="site-static-fallback" id="scriptfree-daily-archive"/);
});

test('Technology and Playbooks reuse source-faithful native preview cards before verified rendering',()=>{
 const tech=fs.readFileSync('technologies.html','utf8'),playbooks=fs.readFileSync('playbooks.html','utf8');
 const pairs=[
  [tech,'scriptfree-technology-catalog','data/technologies-01.json','Browse the full technology catalog'],
  [playbooks,'scriptfree-playbook-catalog','data/playbooks-01.json','Browse all 20 published playbooks']
 ];
 for(const [html,id,source,heading] of pairs){
  const start=html.indexOf('<section class="site-static-fallback" id="'+id+'"');
  assert.ok(start>=0);
  const native=html.slice(start,html.indexOf('</section>',start));
  const preview=native.match(/<ol class="site-static-fallback__stories" data-catalog-date="2026-11-01">([\s\S]*?)<\/ol>/);
  assert.ok(preview,id+' uses the same native card grid as news and Research');
  assert.ok(native.indexOf('</ol>')<native.indexOf(heading));
  assert.ok(native.indexOf(heading)<native.indexOf('site-static-fallback__links'));
  const records=JSON.parse(fs.readFileSync(source,'utf8')).slice(0,3);
  const cards=[...preview[1].matchAll(/<li><article>([\s\S]*?)<\/article><\/li>/g)].map(x=>x[1]);
  assert.equal(cards.length,3);
  for(const [i,row] of records.entries()){
   const card=cards[i];
   if(row.id.startsWith('TECH-')){
    const href=card.match(/<h3><a href="(technology\/[^"]+)">/);
    assert.ok(href&&href[1].startsWith('technology/'+row.id+'-'));
    assert.ok(fs.existsSync(href[1]));
    assert.ok(card.includes('>'+esc(row.name)+'</a></h3>'));
    assert.ok(card.includes('<p>'+esc(row.what)+'</p>'));
    assert.ok(card.includes('<small>'+esc(row.evidence_status)+' · '+esc(row.watch_out)+'</small>'));
   }else{
    assert.ok(card.includes('<h3>'+esc(row.title)+'</h3>'));
    assert.ok(card.includes('<p>'+esc(row.problem)+' '+esc(row.first_step)+'</p>'));
    assert.ok(card.includes('<small>'+esc(row.status)+' · '+esc(row.caveat)+'</small>'));
   }
  }
 }
});

// Keep the human-readable fallback date and total aligned with the same verified
// news edition as its immutable source cards; never imply the three cards are all reports.
test('native news preview heading and report count identify the verified edition',()=>{
 const block=h.slice(h.indexOf('<section class="site-static-fallback" id="scriptfree-daily-archive"'),h.indexOf('<p class="status" id="edition-status"'));
 const date=new Date(edition.edition_date+'T12:00:00Z');
 const label=new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',timeZone:'UTC'}).format(date);
 assert.ok(block.includes('<h2>'+label+' reviewed reports</h2>'));
 assert.ok(block.includes('production-verified '+label+', '+date.getUTCFullYear()+' edition ('+edition.news.length+' reports total)'));
});
