const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../daily-core.js');
const fs=require('node:fs');
const path=require('node:path');
test('review labels become readable without promoting or merging evidence states',()=>{
 const raw='publisher_reviewed_author_reported_preprint';
 assert.equal(C.displayReviewStatus(raw),'Publisher reviewed author reported preprint');
 assert.equal(C.displayReviewStatus('primary_source_reviewed_not_independently_replicated'),'Primary source reviewed not independently replicated');
 assert.equal(C.displayReviewStatus('source-checked; not reproduced'),'source-checked; not reproduced');
 assert.equal(C.displayReviewStatus(null),'');
 const item={review_status:raw};
 assert.ok(C.matchesQuery(item,'author reported preprint'));
 assert.ok(C.matchesQuery(item,raw));
 assert.ok(C.matchesReviewStatus(item,raw));
 assert.equal(C.matchesReviewStatus(item,C.displayReviewStatus(raw)),false);
});
test('archive card and select share the display helper, not transformed filter values',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../whats-new.js'),'utf8');
 assert.ok(source.includes('new Option(C.displayReviewStatus(s),s)'));
 assert.ok(source.includes("element('span',C.displayReviewStatus(item.review_status),'tag')"));
 assert.ok(source.includes('review.title=item.review_status'));
});
