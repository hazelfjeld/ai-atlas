/* AI Updates’ static, immutable daily-edition reader. No user data is stored. */
(()=>{
'use strict';
const C=window.AtlasDailyCore;
const $=id=>document.getElementById(id);
const kinds=[['news','AI news'],['technologies','New technologies'],['terms','New terms'],['site_changes','Updated in AI Updates'],['corrections','Corrections & clarifications']];
const emptySectionCopy={
 news:'No reviewed news item was published in this edition. This does not mean no AI news occurred.',
 technologies:'No newly integrated technology profile was published in this edition. Deferred proposals are not catalog additions.',
 terms:'No newly integrated term page was published in this edition. New to AI Updates is not the same as new to the world.',
 site_changes:'No AI Updates site-change entry was recorded in this edition. This says nothing about external AI developments.',
 corrections:'No correction was recorded in this edition. Earlier revisions remain available in the archive.'
};
let index=null,active=null,edition=null,switchEpoch=0;
let pendingReview='all'; // URL review filters are applied only after integrity checks.
let pendingSource='all'; // Source options are derived exclusively from verified edition records.
function element(tag,text,cls){
 const e=document.createElement(tag);
 if(text!==undefined)e.textContent=String(text);
 if(cls)e.className=cls;
 return e;
}
function status(text){$('edition-status').textContent=text;}
function selectionFeedback(message=''){
 const note=$('edition-selection-error');
 note.textContent=message;
 note.hidden=!message;
}
function currentFilters(){
 return {section:$('section-filter').value,topic:$('topic-filter').value,review:$('evidence-filter').value,source:$('source-filter').value,publication:$('publication-filter').value,query:$('edition-search').value};
}
function populateReviewOptions(e){
 const select=$('evidence-filter'),desired=pendingReview===null?select.value:pendingReview;
 // Source review labels are exact, not inferred evidence categories.
 const statuses=[...new Set(kinds.flatMap(([kind])=>e[kind].map(item=>item.review_status)).filter(x=>typeof x==='string'&&x.length<=120))].sort((a,b)=>a.localeCompare(b));
 select.replaceChildren(new Option('All review labels','all'),...statuses.map(s=>new Option(C.displayReviewStatus(s),s)));
 select.value=statuses.includes(desired)?desired:'all';
 select.disabled=false;pendingReview=null;
}
function populateSourceOptions(e){
 const select=$('source-filter'),desired=pendingSource===null?select.value:pendingSource;
 // Present only actual HTTPS citation hosts, not inferred publishers or domains from text.
 const hosts=[...new Set(kinds.flatMap(([kind])=>e[kind].map(item=>C.sourceHost(item.source_url)).filter(Boolean)))].sort();
 select.replaceChildren(new Option('All sources','all'),...hosts.map(host=>new Option(host,host)));
 select.value=hosts.includes(desired)?desired:'all';
 select.disabled=false;pendingSource=null;
}
function syncVerifiedUrl(){
 // Never promote an unverified or failed archive selection into the address bar.
 if(!edition||!active)return;
 const link=C.filterPermalink(active,currentFilters());
 $('edition-permalink').href=link;
 // Preserve shared native search and any other entry-local history state.
 try{window.history.replaceState(window.history.state,'',link);}
 catch(_){/* Some embedded previews forbid URL changes; the share link remains valid. */}
}
function humanDate(s){
 if(!s)return 'Not reported';
 const d=new Date(/^\d{4}-\d{2}-\d{2}$/.test(s)?s+'T12:00:00Z':s);
 return Number.isFinite(d.valueOf())?new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'short',day:'numeric'}).format(d):'Not reported';
}
function stamp(s){
 if(!s)return 'Not reported';
 const d=new Date(s);
 return Number.isFinite(d.valueOf())?new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(d):'Not reported';
}
function line(label,value,container){
 if(value===undefined||value===null||value==='')return;
 const s=element('span');s.append(element('strong',label+': '),document.createTextNode(String(value)));container.append(s);
}
function href(url,label){
 const u=C.safeSource(url);
 if(!u)return null;
 const a=element('a',label+' ↗');a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function localHref(path,label){
 const safe=C.safeCatalogPath(path);
 if(!safe)return null;
 const a=element('a',label+' →');a.href=safe;return a;
}
function card(item,kind){
 const article=element('article',undefined,'item');
 const top=element('div',undefined,'tags');
 const review=element('span',C.displayReviewStatus(item.review_status),'tag');
 review.classList.add('atlas-status','atlas-status--evidence');
 review.title=item.review_status; // Exact original evidence remains in filters and CSV.
 top.append(review);
 if(item.release_status)top.append(element('span',item.release_status,'tag atlas-status'));
 if(item.category)top.append(element('span',item.category,'tag atlas-topic'));
 if(kind==='news'){
  // Publisher date is not an event, discovery, or newly-added-to-Atlas date.
  const timing=item.publication_date===edition.edition_date?'Published on edition date':
   !item.publication_date?'Publisher date unreported':
   item.publication_date<edition.edition_date?'Earlier report · catch-up':'Published after edition date';
  top.append(element('span',timing,'tag atlas-status'));
 }
 article.append(top,element('h3',item.title),element('p',item.summary));
 if(item.why_it_matters){const p=element('p',undefined,'why');p.append(element('strong','Why it matters: '),document.createTextNode(item.why_it_matters));article.append(p);}
 if(item.caveat){const p=element('p',undefined,'caveat');p.append(element('strong','Limitation: '),document.createTextNode(item.caveat));article.append(p);}
 const dates=element('div',undefined,'fact');
 const bits=[];
 if(item.publication_date)bits.push('Source published '+humanDate(item.publication_date));
 if(item.event_date)bits.push('Event '+humanDate(item.event_date));
 if(item.discovered_at)bits.push('Discovered '+stamp(item.discovered_at));
 if(item.added_to_atlas_at)bits.push('Added to AI Updates '+stamp(item.added_to_atlas_at));
 dates.textContent=bits.join(' · ')||'Dates not independently established';
 article.append(dates);
 if(Array.isArray(item.tags)&&item.tags.length){const tags=element('div',undefined,'tags');item.tags.slice(0,7).forEach(t=>tags.append(element('span',t,'tag')));article.append(tags);}
 const links=element('div',undefined,'links story-footer'),source=href(item.source_url,'Original source'),internal=localHref(item.catalog_path,'Explore in AI Updates');
 if(source){
  source.setAttribute('aria-label','Original source for '+item.title+' (opens in new tab)');
  links.append(source);
 }
 if(internal){
  internal.setAttribute('aria-label','Explore '+item.title+' in AI Updates');
  links.append(internal);
 }
 if(links.childNodes.length)article.append(links);
 return article;
}
function metadata(){
 const m=$('edition-metadata');m.replaceChildren();
 const t=element('span');t.append(document.createTextNode('Last successful publication: '),element('b',index?.last_successful_publish_at?stamp(index.last_successful_publish_at):'none yet'));m.append(t);
 if(!edition){line('Collection',index?.editions?.length?'No verified edition selected':'Awaiting first verified publication',m);return;}
 line('Edition published',stamp(edition.published_at),m);
 line('Archive revision',String(active?.revision||1),m);
 line('Window',stamp(edition.coverage.start)+' – '+stamp(edition.coverage.end),m);
 line('Collection',edition.coverage.status,m);
 line('Sources checked',edition.coverage.sources_checked.length,m);
 line('Source failures',edition.coverage.sources_failed.length,m);
}
function renderSnapshot(){
 const host=$('edition-snapshot');host.replaceChildren();
 host.hidden=!edition;
 if(!edition)return;
 const s=C.editionSnapshot(edition);
 host.append(element('h2','Edition at a glance · '+humanDate(s.editionDate)));
 host.append(element('p',(s.editionDate===C.chicagoDate()?'Chicago edition date is today. ':'This is a dated archive, not today’s edition. ')+
  'Counts describe the selected verified edition; publication dates are not event dates or evidence of independent reproduction. Coverage: '+s.coverageStatus+'.'));
 const dl=element('dl',undefined,'snapshot-grid');
 const metrics=[
  ['Reviewed news cards',s.newsReports],
  ['Source-published on edition date',s.publishedOnEditionDate],
  ['Earlier / catch-up reporting',s.earlierReports],
  ['New Atlas catalog records',s.catalogAdditions],
  ['Atlas website updates',s.siteChanges],
  ['Corrections recorded',s.corrections],
  ['Failed source lookups',s.sourceFailures]
 ];
 if(s.postdatedReports)metrics.splice(3,0,['Source-published after edition',s.postdatedReports]);
 if(s.undatedReports)metrics.splice(3,0,['Publisher date unreported',s.undatedReports]);
 for(const [label,count] of metrics){
  const div=element('div');
  div.append(element('dt',label),element('dd',count));
  dl.append(div);
 }
 host.append(dl);
}
function sourceCoverage(){
 const host=$('source-coverage');host.replaceChildren();host.hidden=!edition;
 if(!edition)return;
 const coverage=edition.coverage;
 const detail=element('details',undefined,'source-audit');
 if(coverage.status!=='complete'||coverage.sources_failed.length)detail.open=true;
 detail.append(element('summary','Source coverage ('+coverage.status+') · '+coverage.sources_checked.length+' checked · '+coverage.sources_failed.length+' failed'));
 // Collection caveats and source failures are evidence, not optional decoration.
 // DOM text nodes prevent a staged source note from becoming executable markup.
 if(typeof coverage.note==='string'&&coverage.note.trim())detail.append(element('p','Collection context: '+coverage.note,'coverage-note'));
 const list=element('ul');
 for(const [items,failed] of [[coverage.sources_checked,false],[coverage.sources_failed,true]]){
  for(const item of items){
   const row=element('li');
   const url=typeof item==='string'?item:item?.url;
   const label=typeof item==='string'?item:(item?.publisher||item?.name||item?.url||'Unnamed source');
   const link=url?href(url,label):null;
   row.append(element('strong',failed?'Unavailable: ':'Checked: '));
   if(link)row.append(link);else row.append(document.createTextNode(String(label)));
   if(item&&typeof item==='object'){
    const details=[];
    if(item.status)details.push('Status: '+String(item.status).replace(/_/g,' '));
    if(item.checked_at)details.push('Checked '+stamp(item.checked_at));
    if(failed&&(item.reason||item.note))details.push('Reason: '+String(item.reason||item.note));
    if(details.length)row.append(document.createTextNode(' · '+details.join(' · ')));
   }
   list.append(row);
  }
 }
 if(!list.childNodes.length)list.append(element('li','No source-by-source details were supplied for this edition.'));
 detail.append(list,element('p','This list describes collection coverage, not every AI announcement. The edition is not exhaustive.'));
 host.append(detail);
}

function renderRevisionDiff(base,entry,delta){
 const host=$('revision-history-content');host.replaceChildren();
 const totals={added:0,updated:0,removed:0};
 for(const kind of kinds)for(const type of Object.keys(totals))totals[type]+=delta[kind[0]][type].length;
 host.append(element('p','Compared with verified revision '+base.revision+' (published '+stamp(base.published_at)+'): '+totals.added+' added, '+totals.updated+' revised, '+totals.removed+' removed across all five sections. These are changes to this archive edition, not necessarily new real-world events.'));
 if(!Object.values(totals).some(Boolean)){host.append(element('p','No record content changed between these two immutable editions.'));return;}
 for(const [kind,title] of kinds){
  const changes=delta[kind];
  if(!changes.added.length&&!changes.updated.length&&!changes.removed.length)continue;
  const group=element('section',undefined,'revision-group');
  group.append(element('h3',title));
  for(const [type,label] of [['added','Added'],['updated','Revised'],['removed','Removed from this revision']]){
   if(!changes[type].length)continue;
   const list=element('ul');
   for(const item of changes[type]){
    const li=element('li');
    li.append(element('strong',label+': '),document.createTextNode(item.title+' '));
    const dest=localHref(item.catalog_path,'Catalog record'),source=href(item.source_url,'Source');
    if(dest){dest.setAttribute('aria-label','Explore '+item.title+' in AI Updates (revision comparison)');li.append(dest);}
    if(source){source.setAttribute('aria-label','Source for '+item.title+' (opens in new tab)');li.append(source);}
    list.append(li);
   }
   group.append(list);
  }
  host.append(group);
 }
}
async function showRevisionDiff(entry,current,epoch){
 const host=$('revision-history'),target=$('revision-history-content');
 host.hidden=true;target.replaceChildren();
 const previous=index.editions.filter(e=>e.date===entry.date&&e.revision<entry.revision).sort((a,b)=>b.revision-a.revision)[0];
 if(!previous)return;
 host.hidden=false;
 target.append(element('p','Checking the previous immutable revision before displaying changes…'));
 try{
  const prior=await readEdition(previous,true); // Re-run SHA-256 and byte-size verification.
  if(epoch!==switchEpoch)return;
  renderRevisionDiff(previous,entry,C.revisionDiff(prior,current));
 }catch(error){
  if(epoch!==switchEpoch)return;
  target.replaceChildren(element('p','Could not verify the earlier revision for comparison ('+error.message+'). The current edition remains independently verified; no unverified diff is shown.'));
 }
}
function render(){
 if(!edition)return;
 const section=$('section-filter').value,topic=$('topic-filter').value,review=$('evidence-filter').value,source=$('source-filter').value,publication=$('publication-filter').value,query=$('edition-search').value;
 const summary=$('edition-summary');summary.hidden=false;
 $('summary-content').replaceChildren(...edition.tldr.map(s=>element('p',s)));
 const content=$('edition-content');content.replaceChildren();
 let visible=0,total=0;
 for(const [kind,label] of kinds){
  if(section!=='all'&&section!==kind)continue;
  total+=edition[kind].length;
  const records=edition[kind].filter(item=>C.matchesTopic(item,topic)&&C.matchesReviewStatus(item,review)&&C.matchesSource(item,source)&&C.matchesPublicationTiming(item,kind,edition.edition_date,publication)&&C.matchesQuery(item,query));
  // An unfiltered edition always shows all five sections, including honest zeros.
  // A topic-filtered view avoids five repetitive empty sections.
  if(!records.length&&(topic!=='all'||review!=='all'||source!=='all'||publication!=='all'||query.trim()))continue;
  visible+=records.length;
  const s=element('section'),heading=element('div',undefined,'heading'),title=element('h2',label);
  heading.append(title,element('span',records.length+' entries'));s.append(heading);
  if(records.length){
   const grid=element('div',undefined,'cards');records.forEach(x=>grid.append(card(x,kind)));s.append(grid);
  }else{
   s.append(element('p',emptySectionCopy[kind],'empty'));
  }
  content.append(s);
 }
 $('filter-results').textContent='Showing '+visible+' of '+total+' records in the selected collection'+(topic!=='all'||review!=='all'||source!=='all'||publication!=='all'||query.trim()?' matching your filters.':'.');
 if(!visible&&(topic!=='all'||review!=='all'||source!=='all'||publication!=='all'||query.trim()))content.append(typeof sharedCollectionEmpty === 'function' ? sharedCollectionEmpty('Try a broader topic or search. This is not a claim that no AI news occurred.', 'reset-filters') : element('p','No entries match those filters. Try a broader topic or search. This is not a claim that no AI news occurred.','empty collection-empty'));
 syncVerifiedUrl();
 // An older verified edition may be filtered while a new revision is loading;
 // only the current revision request may clear its loading announcement.
}
async function request(path){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000);
 try{const response=await fetch(path,{cache:'no-store',signal:controller.signal});if(!response.ok)throw new Error('HTTP '+response.status+' for '+path);return await response.arrayBuffer();}
 finally{clearTimeout(timeout);}
}
function decode(bytes){return JSON.parse(new TextDecoder().decode(bytes));}
async function sha256(bytes){
 if(!globalThis.crypto?.subtle)throw new Error('HTTPS is required for publication checks');
 const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function readEdition(entry,quiet=false){
 if(!quiet)status('Loading '+humanDate(entry.date)+' and checking its published SHA-256…');
 const bytes=await request(entry.path);
 if(bytes.byteLength!==entry.bytes)throw new Error('Edition size mismatch. A CDN cache may be stale.');
 if(await sha256(bytes)!==entry.sha256)throw new Error('Edition checksum mismatch. No partially updated content is shown.');
 return C.validateEdition(decode(bytes),entry);
}
async function switchEdition(entry,deferInitialFailure=false){
 if(!entry)return;
 const requestEpoch=++switchEpoch;
 selectionFeedback(); // Remove the prior inline error when trying another revision.
 $('edition-content').setAttribute('aria-busy','true');
 try{
  const e=await readEdition(entry);
  if(requestEpoch!==switchEpoch)return; // Ignore late responses from superseded archive selections.
  edition=e;active=entry;
  populateReviewOptions(e);populateSourceOptions(e);
  $('edition-permalink-wrap').hidden=false;
  $('export-verified').disabled=false;
  $('date-display').textContent=humanDate(entry.date);
  $('edition-search').disabled=false; // Search only after this edition passed byte, SHA-256 and schema verification.
  metadata();sourceCoverage();renderSnapshot();render();
  // The theme and navigation scripts can load even when this reader or its
  // archive data fails. Hide static archive links only after verified content
  // is actually rendered; otherwise keep the recovery route readable.
  document.documentElement.classList.add('atlas-daily-ready');
  void showRevisionDiff(entry,e,requestEpoch);
  const today=C.chicagoDate();
  const todayPublished=!!C.selection(index,today).todayEntry;
  const prefix=entry.date===today?'Today’s verified edition':todayPublished?'Archived edition '+humanDate(entry.date):'Today’s edition ('+humanDate(today)+') is awaiting publication. Showing archived edition '+humanDate(entry.date);
  const caveat=e.coverage.status==='complete'?'':' · source coverage '+e.coverage.status;
  status(prefix+' · published '+stamp(entry.published_at)+caveat+'. AI coverage is curated, not exhaustive.');
  $('edition-select').value=entry.path;
  $('edition-content').setAttribute('aria-busy','false');
  return true;
 }catch(err){
  if(requestEpoch!==switchEpoch)return false;
  // Intermediate automatic recovery is still loading, not a terminal error.
  if(deferInitialFailure&&!edition&&!active)return false;
  $('edition-content').setAttribute('aria-busy','false');
  if(edition&&active){
   // Never erase an earlier integrity-verified edition after a failed archive selection.
   $('edition-select').value=active.path;
   selectionFeedback('Could not open '+humanDate(entry.date)+' revision '+entry.revision+': '+err.message+'. Still showing the previously verified edition.');
   status('Could not verify '+humanDate(entry.date)+': '+err.message+'. Keeping the previously verified '+humanDate(active.date)+' edition; unverified records were not displayed.');
  }else{
   selectionFeedback('Could not open '+humanDate(entry.date)+' revision '+entry.revision+': '+err.message+'. No unverified records are shown.');
   edition=null;active=null;$('evidence-filter').disabled=true;$('source-filter').disabled=true;$('export-verified').disabled=true;$('edition-permalink-wrap').hidden=true;$('revision-history').hidden=true;metadata();sourceCoverage();renderSnapshot();$('edition-summary').hidden=true;
   $('edition-content').replaceChildren(element('div','Edition verification failed. No daily records passed validation; the evergreen catalog remains available.','empty'));
   status('Cannot display this edition: '+err.message);
  }
  return false;
 }
}
function populateArchive(selected){
 const select=$('edition-select');
 select.replaceChildren();
 const archive=C.fallbackOrder(index);
 if(!archive.length){select.add(new Option('Awaiting first edition',''));select.disabled=true;return;}
 select.disabled=false;
 for(const item of archive){
  const title=humanDate(item.date)+(item.revision>1?' · revision '+item.revision:'')+' · '+stamp(item.published_at);
  select.add(new Option(title,item.path));
 }
 select.value=selected.path;
}
async function start(){
 if(!C){status('Daily reader failed to initialize.');return;}
 document.documentElement.classList.add('atlas-daily-reader-started');
 const today=C.chicagoDate();$('date-display').textContent=humanDate(today);
 const filters=C.viewFilters(window.location.search);
 const refinements=$('edition-refine');
 // Initial mobile view should show the date picker, real search, and stories.
 // Keep deep-linked advanced filters expanded so their state is not hidden.
 const advancedSelected=['section','topic','review','source','publication']
  .some(key=>filters[key]!=='all');
 if(typeof window.matchMedia==='function'&&
    window.matchMedia('(max-width: 560px)').matches&&!advancedSelected){
  refinements.open=false;
 }
 $('section-filter').value=filters.section;
 $('topic-filter').value=filters.topic;
 $('publication-filter').value=filters.publication;
 $('edition-search').value=filters.query;
 pendingReview=filters.review;
  pendingSource=filters.source;
 try{
  index=C.validateIndex(decode(await request('data/daily/index.json')));
  const requested=C.requestedEdition(index,window.location.search,today);
  const available=C.fallbackOrder(index,today);
  const candidates=requested.entry?[requested.entry,...available.filter(e=>e.path!==requested.entry.path)]:available;
  metadata();
  if(!candidates.length){
   const missing=index.editions.length?'Awaiting a verified edition dated on or before '+humanDate(today)+'. Future-dated editions are not displayed.':'Awaiting the first reviewed daily edition for '+humanDate(today)+'. No headlines have been published yet.';
   status((requested.specified?'The requested archive revision cannot be displayed. ':'')+missing);
   $('edition-select').replaceChildren(new Option('Awaiting verified edition',''));
   $('edition-select').disabled=true;
   const message=index.editions.length?
    'No verified archive edition is available on or before '+humanDate(today)+'. Future-dated editions are not displayed.':
    'Awaiting the first reviewed edition. No unverified headlines are displayed as news.';
   $('edition-content').setAttribute('aria-busy','false');
   $('edition-content').replaceChildren(element('div',message,'empty'));
   return;
  }
  populateArchive(candidates[0]);
  const select=$('edition-select');
  select.disabled=true; // Keep initial recovery isolated from manual archive selection.
  let failures=0;
  // The archive already has more than four versions. Recover across up to thirty-two
  // immutable editions before requiring an explicit older selection.
  const attempts=candidates.slice(0,32);
  for(const [i,entry] of attempts.entries()){
   if(await switchEdition(entry,i<attempts.length-1)){
    let notice='';
    if(requested.specified){
     if(requested.entry&&entry.path===requested.entry.path)notice='Opened requested dated archive revision. ';
     else if(requested.reason==='future')notice='The requested future-dated edition is not yet available. ';
     else if(requested.reason==='invalid')notice='The requested archive date or revision is invalid. ';
     else notice='The requested edition is unavailable or failed integrity verification. ';
    }
    if(failures)notice+='Skipped '+failures+' archive revision(s) that failed integrity verification. ';
    if(notice)status(notice+$('edition-status').textContent);
    select.disabled=false;
    return;
   }
   failures++;
  }
  select.disabled=false;
  status('The '+failures+' recent archive edition(s) failed integrity verification. No unverified news is shown; older editions remain selectable.');
 }catch(err){
  status('Daily archive unavailable: '+err.message+'. Previously verified Atlas reference material remains accessible.');
  $('edition-content').setAttribute('aria-busy','false');
  // Reuse the shared collection recovery panel and the catalog's full reload.
  // A fresh load revalidates the index and every selected edition, including its hash.
  const recovery=element('div',undefined,'empty collection-empty');
  const retry=element('button','Retry loading','btn');
  retry.type='button';retry.onclick=()=>window.location.reload();
  recovery.append(element('h3','Daily archive unavailable'),element('p','No unverified headlines are shown when the edition index cannot be validated.'),retry);
  $('edition-content').replaceChildren(recovery);
 }
}
$('edition-select').addEventListener('change',()=>{
 const entry=index?.editions.find(e=>e.path===$('edition-select').value);
 if(entry)void switchEdition(entry);
});
$('section-filter').addEventListener('change',render);
$('topic-filter').addEventListener('change',render);
$('evidence-filter').addEventListener('change',render);
$('source-filter').addEventListener('change',render);
$('publication-filter').addEventListener('change',render);
$('edition-search').addEventListener('input',()=>{if(edition)render();});
$('export-verified').addEventListener('click',()=>{
 // Do not export anything that has not passed immutable byte + SHA-256 checks.
 if(!edition||!active)return;
 const csv=C.citationCsv(edition,active,currentFilters());
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=element('a');a.href=url;a.download='ai-updates-'+active.date+'-v'+active.revision+'-evidence.csv';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
});
$('reset-filters').addEventListener('click',()=>{
 $('edition-search').value='';
 $('section-filter').value='all';
 $('topic-filter').value='all';
 $('evidence-filter').value='all';
 $('source-filter').value='all';
 $('publication-filter').value='all';
 if(edition)render();
 // Keep focus on Reset; focusing search here opens the software keyboard on mobile.
});
void start();
})();
