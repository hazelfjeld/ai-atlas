const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('Editorial status pills share wrap-safe geometry without replacing warning colors',()=>{
 const css=read('site-chrome.css');
 const block=css.split('/* atlas-shared-editorial-metadata:begin */')[1]?.split('/* atlas-shared-editorial-metadata:end */')[0];
 assert.ok(block);
 const selectors=block.slice(block.indexOf('.app-shell span.pill')).split('{')[0].split(',').map(s=>s.trim());
 assert.deepEqual(selectors,['.app-shell span.pill','#record-dialog span.pill','#detail .modal-head span.pill','.shell:has(> .site-chrome.research-site-chrome) span.pill','.playbook-shell .playbook span.pill','#edition-content .item > .tags:first-child > span.atlas-status']);
 const geometry=block.split('{')[1].split('}')[0];
 for(const v of ['max-width:100%','min-width:0','font-size:11px','border-radius:4px','white-space:normal','overflow-wrap:anywhere'])assert.ok(geometry.includes(v),v);
 assert.doesNotMatch(geometry,/background:|color:/);
 const neutral=block.match(/#record-dialog \.dialog-head span\.pill\.muted,\s*#detail \.modal-head span\.pill\{([^}]+)\}/);
 assert.ok(neutral, 'Neutral dialog labels share a narrowly scoped palette');
 for(const v of ['background:var(--atlas-topic-bg)','color:var(--atlas-topic-ink)','border:1px solid var(--atlas-card-line)'])assert.ok(neutral[1].includes(v),v);
 assert.ok(read('app.css').includes('.pill.evaluation{background:#eaf0f7;color:#416884}'));
 const app=read('app.js');
 const offline=read('downloads/Atlas_Demo_Offline.html');
 const headerExpression="r._type==='safety'?reportPill(r.kind):hasEvidenceNotice(r)?'':pill(plainStatus(r),'muted')";
 assert.ok(app.includes(headerExpression), 'Safety warning path retains priority; compact metadata still uses a neutral pill');
 assert.ok(offline.includes(headerExpression), 'Offline header retains the identical branching');
 const vm=require('node:vm');
 const status=app.match(/^function plainStatus\(r\)\{[^\n]+\}/m)?.[0];
 const notice=app.match(/^function hasEvidenceNotice\(r\)\{[^\n]+\}/m)?.[0];
 assert.ok(status && notice, 'Use the actual status and notice predicates');
 const render=(r)=>vm.runInNewContext(status+'\n'+notice+'\n'+headerExpression,{
  r,reportPill:kind=>'report:'+kind,pill:(value,tone)=>tone+':'+value
 });
 assert.equal(render({_type:'safety',kind:'incident',evidence_status:'x'.repeat(100)}),'report:incident');
 assert.equal(render({_type:'technologies',evidence_status:'x'.repeat(80)}),'muted:'+'x'.repeat(80));
 assert.equal(render({_type:'technologies',evidence_status:'x'.repeat(81)}),'');
 assert.equal(render({_type:'papers',review_status:'x'.repeat(100)}),'muted:'+'x'.repeat(100));
 const bodyNotice="hasEvidenceNotice(r)?\x60<p class=\"record-evidence-notice\">\x24{E(plainStatus(r))}</p>\x60:''";
 assert.ok(app.includes(bodyNotice) && offline.includes(bodyNotice),'Long evidence remains escaped and visible in the reading body');
 assert.ok(read('app.css').includes('.pill.warning{background:var(--orange-soft);color:var(--orange)}'));
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes('<style>'+css+'</style>'));
});
test('Archive evidence, release and timing remain status labels; categories remain topics',()=>{
 const source=read('whats-new.js');
 assert.ok(source.includes("review.classList.add('atlas-status','atlas-status--evidence')"));
 assert.ok(source.includes('review.title=item.review_status'));
 assert.ok(source.includes("element('span',item.release_status,'tag atlas-status')"));
 assert.ok(source.includes("element('span',timing,'tag atlas-status')"));
 assert.ok(source.includes("element('span',item.category,'tag atlas-topic')"));
 assert.ok(source.includes('new Option(C.displayReviewStatus(s),s)'));
 assert.ok(source.includes("element('span',C.displayReviewStatus(item.review_status),'tag')"));
});
