(async () => {
'use strict';
/* atlas-search-recovery:begin */
// Native pages retain their browse link if shared chrome cannot load. Discover
// must still submit its real catalog search when app.js itself is available.
// The parser-loaded shared handler remains the only handler on normal loads.
if (!document.documentElement.classList.contains('atlas-enhanced')) {
  const form = document.getElementById('global-search');
  if (form) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      const query = (form.querySelector('input[type="search"]')?.value || '').trim();
      const destination = '#/search' + (query ? '?q=' + encodeURIComponent(query) : '');
      if (window.location.hash === destination) window.dispatchEvent(new Event('hashchange'));
      else window.location.hash = destination;
    });
    form.classList.add('atlas-search-recovery');
  }
}
/* atlas-search-recovery:end */
let D;
try { D = await window.ATLAS_READY; } catch(error) { const page = document.getElementById('page'); page.classList.add('catalog-recovery'); page.setAttribute('role','status'); page.textContent = 'Catalog could not load: ' + error.message + ' No incomplete catalog is shown. '; const retry = document.createElement('button'); retry.textContent = 'Retry loading'; retry.onclick = () => location.reload(); page.append(retry); return; }
const C=window.AtlasCore;
document.getElementById('page').removeAttribute('role');
if(document.getElementById('catalog-loading'))document.getElementById('catalog-loading').remove();
if(!D||!C){document.getElementById('page').textContent='The catalog could not load. Run the included build command, or use the self-contained preview.';return;}
const {escapeHTML:E,safeURL,formatDate:date,matches,csv,bibtex}=C;
const $=id=>document.getElementById(id), page=$('page'), dialog=$('record-dialog');
let recordReturnFocus = null;
const STORE='atlas.notebook.v1';
// GitHack serves unrelated repositories on a shared origin. Never persist personal notes there.
const SHARED_HOST=['raw.githack.com','rawcdn.githack.com'].includes(location.hostname);
const STORAGE_NOTICE=SHARED_HOST?'On GitHack, notes and bookmarks are session-only. Export your notebook before closing or reloading; avoid sensitive information.':'Browser storage is unavailable. Export a notebook backup before closing.';
const icons={games:'M7 7h10a3 3 0 0 1 3 3l1 7a2 2 0 0 1-3 2l-3-3H9l-3 3a2 2 0 0 1-3-2l1-7a3 3 0 0 1 3-3z M7 10v4 M5 12h4 M16 11h.01 M18 13h.01',overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',technologies:'M12 3 3 8l9 5 9-5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',dictionary:'M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3z M12 6v16',safety:'M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4z M8 12l3 3 5-6',papers:'M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7',playbooks:'M4 4h16v16H4z M8 8h8 M8 12h5 M8 16h7',compare:'M4 5h6v14H4z M14 5h6v14h-6z M10 12h4',saved:'M6 3h12v18l-6-4-6 4V3z',sources:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c5 5 5 13 0 18-5-5-5-13 0-18z',search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M16 16l5 5'};
const icon=(name)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]||icons.overview}"/></svg>`;
const all=[...D.technologies.map(r=>({...r,_type:'technologies',_title:r.name})),...D.terms.map(r=>({...r,_type:'dictionary',_title:r.term})),...D.papers.map(r=>({...r,_type:'papers',_title:r.title})),...D.alerts.map(r=>({...r,_type:'safety',_title:r.title})),...D.playbooks.map(r=>({...r,_type:'playbooks',_title:r.title})),...(D.reviewQueue||[]).map(r=>({...r,_type:'queue',_title:r.title}))];
all.forEach(r=>r._search=C.searchable(r));
const byID=new Map(all.map(r=>[r.id,r])), validIDs=new Set(byID.keys());
const sets={technologies:all.filter(r=>r._type==='technologies'),dictionary:all.filter(r=>r._type==='dictionary'),papers:all.filter(r=>r._type==='papers'),safety:all.filter(r=>r._type==='safety'),playbooks:all.filter(r=>r._type==='playbooks'),queue:all.filter(r=>r._type==='queue')};
// Curated method-only view: keep the original imported primary topics and catalog bytes unchanged.
const TECHNIQUE_IDS=window.AtlasGames.techniqueIds;
let notebook={schema:1,saved:[],notes:{},compare:[]},persist=!SHARED_HOST;
try{if(!SHARED_HOST){const raw=localStorage.getItem(STORE);if(raw)notebook=C.validateNotebook(JSON.parse(raw),validIDs);}}catch{persist=false;}
let state={}, view='overview', currentRows=[], timer, toastTimer, conceptMonth;
const labels={/* atlas-app-primary-labels:begin */
"overview":"Discover",
"dictionary":"Concept dictionary",
"technologies":"Technology profiles",
"games":"Games",
"playbooks":"Playbooks",
/* atlas-app-primary-labels:end */safety:'Safety observatory',papers:'Research library',compare:'Compare tools',saved:'Your notebook',sources:'Sources & coverage',search:'Search AI Updates',queue:'Review queue'};
function saveNotebook(){if(SHARED_HOST){persist=false;toast(STORAGE_NOTICE);return false;}try{localStorage.setItem(STORE,JSON.stringify(notebook));persist=true;return true;}catch{persist=false;toast('Storage is unavailable. Export your notebook to keep changes.');return false;}}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3800);}
function href(v,params={}){const q=new URLSearchParams(Object.entries(params).filter(([,val])=>val!==''&&val!==undefined));return '#/'+v+(q.size?'?'+q:'');}
function recordHref(r){if(r._type==='technologies'&&!window.ATLAS_OFFLINE)return C.technologyPath(r);if(r._type==='dictionary'&&!window.ATLAS_OFFLINE)return C.termPath(r);return href(r._type==='queue'?'queue':r._type,{record:r.id});}
function goto(v,params={}){const h=href(v,params);if(location.hash===h)route();else location.hash=h;}
function updateURL(){const h=href(view,state);try{history.replaceState(null,'',h);}catch{location.hash=h;}}
function parse(){const raw=location.hash.replace(/^#\/?/,'')||'overview';const [v,q]=raw.split('?');const alias=[...$('navigation').querySelectorAll('a[data-view-aliases]')].find(link=>(link.dataset.viewAliases||'').split(/\s+/).includes(v))?.dataset.view;view=alias||(Object.hasOwn(labels,v)?v:'overview');state=Object.fromEntries(new URLSearchParams(q||''));}
function unique(rows,key){return [...new Set(rows.flatMap(r=>Array.isArray(r[key])?r[key]:[r[key]]).filter(Boolean))].sort((a,b)=>a.localeCompare(b));}
function cleaned(r){return Object.fromEntries(Object.entries(r).filter(([k])=>!k.startsWith('_')));}
function chips(tags=[],target=''){return `<div class="chips">${tags.map(t=>target?`<button class="chip chip-button" data-go="${target}" data-tag="${E(t)}">${E(t)}</button>`:`<span class="chip">${E(t)}</span>`).join('')}</div>`;}
function pill(s,cls=''){return `<span class="pill ${cls}">${E(s)}</span>`;}
function reportPill(kind){return pill(kind,kind==='Real-world incident'?'incident':kind==='Misuse report'?'warning':kind==='Controlled evaluation'?'evaluation':kind==='Research finding'?'paper':'');}
function ext(url,text,cls=''){const u=safeURL(url);return u?`<a class="${cls}" href="${E(u)}" target="_blank" rel="noopener noreferrer">${E(text)} ↗</a>`:`<span>${E(text)} · link unavailable</span>`;}
function saveButton(r){const yes=notebook.saved.includes(r.id);return `<button class="icon-button ${yes?'saved':''}" data-save="${E(r.id)}" aria-label="${yes?'Unsave':'Save'} ${E(r._title)}" aria-pressed="${yes}" title="${yes?'Remove from notebook':'Save to notebook'}">${icon('saved')}</button>`;}
function paperSort(rows){return [...rows].sort((a,b)=>(b.published_at||'').localeCompare(a.published_at||'')||a.title.localeCompare(b.title));}
function reportSort(rows){return [...rows].sort((a,b)=>(b.updated_at||b.published_at||'').localeCompare(a.updated_at||a.published_at||''));}
function plainStatus(r){const status=r.evidence_status||r.review_status||r.level||r.status||'';return status.replace(' — not reviewed this edition','').replace('Core capability verified','Core capability checked');}
function renderNav(){
  // The first-render navigation is canonical; enhance it in place without rerouting links.
  const nav=$('navigation');
  nav.querySelectorAll('a[data-view]').forEach(link=>{
    const key=link.dataset.view, active=key===view;
    link.classList.toggle('active',active);
    if(active)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
    const counter=link.querySelector('.nav-count');
    if(counter){
      const count=key==='saved'?notebook.saved.length:(sets[key]?.length||0);
      const label=link.querySelector('span:not(.nav-count)')?.textContent?.trim();
      if(label && typeof window.syncSharedRailCount==='function'){
        window.syncSharedRailCount(link,count,label,counter,key==='saved'?'saved records':'catalog records');
      }else counter.textContent=Number(count).toLocaleString();
    }
  });
  // Keep both primary AND secondary mobile destinations synchronized with the
  // canonical desktop rail. A deep-linked secondary section must not look like
  // Discover is still selected or hide its active destination in More sections.
  const mobileNav = document.getElementById('discover-mobile-nav');
  const current = nav.querySelector('a.nav-link[aria-current="page"]');
  if (window.atlasSyncDiscoverMobileSelection) {
    window.atlasSyncDiscoverMobileSelection(mobileNav, current);
  } else if (mobileNav) {
    // Recovery only: derive the selected native link from the existing rail.
    // Never mark the default Discover link current after app hydration.
    const links = [...mobileNav.querySelectorAll('.site-mobile-chrome__menu a[href]:not(.site-mobile-chrome__brand)')];
    const label = current?.querySelector('span:not(.nav-count)')?.textContent?.trim();
    const selected = label && links.find(link => link.textContent.trim() === label);
    for (const link of links) {
      if (link === selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    mobileNav.dataset.atlasSelectionRecovered = 'true';
  }
  const mobileMore=document.querySelector('#discover-mobile-nav details.site-mobile-chrome__more');
  const more=$('additional-navigation');
  // Auto-reveal the active secondary route in both rails. A later primary
  // hash navigation must collapse ONLY disclosures opened automatically,
  // leaving an explicitly opened More sections menu untouched.
  const syncAutomaticDisclosure=window.atlasSyncAutomaticDisclosure;
  if(syncAutomaticDisclosure){
    syncAutomaticDisclosure(mobileMore,!!mobileMore?.querySelector('a[aria-current="page"]'));
    syncAutomaticDisclosure(more,!!more?.querySelector('a[aria-current="page"]'));
  } else {
    // Native recovery: expose an active secondary route, without overriding
    // a visitor's deliberate disclosure choice on later hash transitions.
    for (const disclosure of [mobileMore, more]) {
      if (!disclosure) continue;
      if (!disclosure.dataset.atlasRecoveryBound) {
        disclosure.querySelector(':scope > summary')?.addEventListener('click', () => {
          delete disclosure.dataset.atlasAutoOpened;
          disclosure.dataset.atlasManualTouched = 'true';
        });
        disclosure.dataset.atlasRecoveryBound = 'true';
      }
      const selected = !!disclosure.querySelector('a[aria-current="page"]');
      if (selected && !disclosure.open && disclosure.dataset.atlasManualTouched !== 'true') {
        disclosure.open = true;
        disclosure.dataset.atlasAutoOpened = 'true';
      } else if (!selected && disclosure.dataset.atlasAutoOpened === 'true') {
        disclosure.open = false;
        delete disclosure.dataset.atlasAutoOpened;
      }
    }
  }
  if(window.ATLAS_OFFLINE){
    // Keep the downloaded drawer aligned with the desktop rail: these two
    // online-only destinations are not bundled. Match the canonical hrefs,
    // not translated labels or another independently maintained route list.
    const mobileLinks = mobileNav?.querySelectorAll('a[href]') || [];
    for (const id of ['daily','offline']) {
      const link = nav.querySelector(`[data-static="${id}"]`);
      if (!link) continue;
      link.hidden = true;
      const href = link.getAttribute('href');
      for (const mobile of mobileLinks) {
        if (mobile.getAttribute('href') === href) mobile.hidden = true;
      }
    }
    const demo=nav.querySelector('[data-static="demo"]'), encyclopedia=nav.querySelector('[data-static="encyclopedia"]');
    if(demo)demo.setAttribute('href','#/overview');
    if(encyclopedia)encyclopedia.setAttribute('href','#/dictionary');
  }
  // The compact mobile workspace title must follow hash navigation, not stay
  // on Discover after a Research, Safety or catalog section is selected.
  // Read the currently selected canonical rail label instead of duplicating
  // another set of navigation names or changing native/no-script links.
  const mobileHeading=document.querySelector('.discover-mobile-chrome');
  // Discover's visible desktop title and native/mobile route announcement use
  // the same selected canonical rail label, as the standalone shared chrome.
  const selectedName=nav.querySelector('a.nav-link[aria-current="page"] span:not(.nav-count)');
  const currentName=selectedName?.textContent?.trim()||labels[view];
  if(window.atlasSyncSharedWorkspaceContext){
    window.atlasSyncSharedWorkspaceContext(mobileHeading,currentName,$('breadcrumb'),
      mobileHeading?.querySelector('#discover-mobile-nav > summary'));
  }else{
    // Recovery when the shared chrome script itself fails: keep real labels.
    if(mobileHeading){
      mobileHeading.dataset.pageLabel=currentName;
      mobileHeading.setAttribute('aria-label','AI Updates mobile header · '+currentName);
      mobileHeading.querySelector('#discover-mobile-nav > summary')?.setAttribute('aria-label','Toggle navigation · '+currentName);
    }
    $('breadcrumb').textContent=currentName;
  }
  document.title=view==='overview'?'AI Updates — AI research, tools & concepts':currentName+' · AI Updates';
  $('snapshot-date').textContent=date(D.meta.research_checked_on);
  renderDock();
}
function renderDock(){
 const rows=notebook.compare.map(id=>byID.get(id)).filter(Boolean);
 const dock=$('compare-dock');
 // Rebuilding this dock can detach its focused Remove/Clear/Compare control.
 const focused=dock.contains(document.activeElement);
 const focusedIndex=focused?[...dock.querySelectorAll('button[data-compare]')].indexOf(document.activeElement):-1;
 const focusedClear=focused&&document.activeElement.matches('[data-action="clear-compare"]');
 dock.hidden=!rows.length||view==='compare';
 dock.innerHTML=`<span>${rows.length}/3 selected</span><div class="compare-items">${rows.map(r=>`<button data-compare="${r.id}" aria-label="Remove ${E(r.name)} from comparison">${E(r.name)} ×</button>`).join('')}</div><a class="btn" href="#/compare">Compare tools →</a><button class="btn" data-action="clear-compare">Clear</button>`;
 if(focused){
  const removals=dock.querySelectorAll('button[data-compare]');
  const target=dock.hidden?$('main'):focusedClear?dock.querySelector('[data-action="clear-compare"]'):focusedIndex>=0?(removals[Math.min(focusedIndex,removals.length-1)]||dock.querySelector('a[href="#/compare"]')):dock.querySelector('a[href="#/compare"]');
  target?.focus({preventScroll:true});
 }
}
function head(eyebrow,title,desc,actions=''){return `<div class="page-head"><div><div class="eyebrow"><span class="tiny-square"></span>${E(eyebrow)}</div><h1>${E(title)}</h1><p>${E(desc)}</p></div>${actions?`<div class="head-actions">${actions}</div>`:''}</div>`;}
function techCard(r){return `<article class="card"><div class="card-top"><span class="eyebrow" style="font-size:8px">${E(r.section.replace(/^\d+ · /,''))}</span>${saveButton(r)}</div><h3><a href="${recordHref(r)}">${E(r.name)}</a></h3><p class="description">${E(r.what)}</p><div class="edge"><b>Where it has an edge</b>${E(r.edge)}</div>${chips(r.tags)}<div class="card-note">${E(plainStatus(r))}</div><div class="card-bottom"><a href="${recordHref(r)}">View profile ↗</a><button class="btn small ${notebook.compare.includes(r.id)?'primary':''}" data-compare="${r.id}" aria-pressed="${notebook.compare.includes(r.id)}">${notebook.compare.includes(r.id)?'Selected':'Compare +'}</button></div></article>`;}
function termCard(r){return `<article class="card"><div class="card-top"><span class="eyebrow" style="font-size:8px">${E(r.topic)}</span>${saveButton(r)}</div><h3><a href="${recordHref(r)}">${E(r.term)}</a></h3><p class="description">${E(r.definition)}</p>${chips(r.tags)}<div class="card-bottom"><span>${E(r.level)}${view==='dictionary'&&state.added==='this-month'&&conceptMonth?.dates.has(r.id)?` · Added ${E(date(conceptMonth.dates.get(r.id)))}`:''}</span><a href="${recordHref(r)}">Definition & connections ↗</a></div></article>`;}
function alertCard(r){return `<article class="card"><div class="card-top">${reportPill(r.kind)}${saveButton(r)}</div><h3><a href="${recordHref(r)}">${E(r.title)}</a></h3><p class="description">${E(r.summary)}</p>${chips(r.tags.slice(0,3),'safety')}<div class="card-note">${E(r.publisher)} · ${E(r.review_status)}<br>Event: ${E(r.event_date||'Not specified')}</div><div class="card-bottom"><span>Updated ${date(r.updated_at)}</span><a href="${recordHref(r)}">Read the evidence ↗</a></div></article>`;}
function paperRow(r){return `<article class="paper-row"><time datetime="${E(r.published_at)}">${date(r.published_at)}</time><div><h3><a href="${recordHref(r)}">${E(r.title)}</a></h3><p>${E(r.summary||'New metadata discovery. Read the primary source before drawing conclusions; no editorial summary or methods review yet.')}</p><div class="chips">${r.tags.slice(0,3).map(t=>`<button class="chip chip-button" data-go="papers" data-tag="${E(t)}">${E(t)}</button>`).join('')}<span class="chip">${E(r.review_status)}</span>${r.withdrawn?'<span class="pill warning">Withdrawn</span>':''}</div></div>${saveButton(r)}</article>`;}
function playbookCard(r){return `<article class="card"><div class="card-top"><span class="playbook-number">${E(r.id.replace('PB-',''))}</span>${saveButton(r)}</div><h3><a href="${recordHref(r)}">${E(r.title)}</a></h3><p class="description">${E(r.problem)}</p><div class="link-cluster">${r.technology_ids.map(id=>{const t=byID.get(id);return t?`<a href="${recordHref(t)}">${E(t.name)}</a>`:'';}).join('')}</div><div class="step-label">Starting point</div><p class="playbook-text">${E(r.first_step)}</p><div class="card-bottom" style="margin-top:18px"><span>Editorial · not a tested full stack</span><a href="${recordHref(r)}">Open playbook ↗</a></div></article>`;}
function queueCard(r){return `<article class="card"><div class="card-top">${pill('Unreviewed candidate','warning')}${saveButton(r)}</div><h3><a href="${recordHref(r)}">${E(r.title)}</a></h3><p class="description">${E(r.summary||'Discovered from a configured publisher feed. This is not a verified incident or a reviewed paper.')}</p><div class="card-bottom"><span>${date((r.published_at||'').slice(0,10))}</span>${ext(r.source_url,'Source')}</div></article>`;}
function empty(title,body,action=''){return `<div class="empty"><h3>${E(title)}</h3><p>${E(body)}</p>${action}</div>`;}
function overview(){return window.AIUpdatesDiscovery.render(D,{topic:state.topic||'all',offline:!!window.ATLAS_OFFLINE});}
async function loadDailyPreview(){
 const node=$('daily-preview-status');
 if(!node||window.ATLAS_OFFLINE)return;
 try{
  const response=await fetch('data/daily/index.json',{cache:'no-store'});
  if(!response.ok)throw new Error('Daily index unavailable');
  const index=await response.json();
  if(index.schema!==1||index.timezone!=='America/Chicago'||!Array.isArray(index.editions))throw new Error('Unsupported daily index');
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  const today=parts.year+'-'+parts.month+'-'+parts.day;
  const todayPublished=index.editions.some(e=>e.date===today);
  const latest=[...index.editions].sort((a,b)=>String(b.date).localeCompare(String(a.date))||Number(b.revision)-Number(a.revision))[0];
  if(!node.isConnected)return;
  node.textContent=todayPublished?'A published '+today+' edition is ready. Open the archive to inspect its sources and limitations.':latest?'Today’s edition is still pending. The newest published edition is '+latest.date+'.':'First reviewed edition pending. No news items have been published yet.';
 }catch{
  if(node.isConnected)node.textContent='Daily publication status could not be checked. Open the archive for an explicit status.';
 }
}
const viewInfo={technologies:['BUILD WITH INTENT','A technology for the problem.',`${D.technologies.length} profiles (${D.publication.prepared_counts.technologies} preserved originals) organized by conditional advantages, problem fit and tradeoffs. Later additions have a separate source-review scope.`],dictionary:['UNDERSTAND THE MECHANISM','The concept dictionary.',`${D.terms.length.toLocaleString('en-US')} connected concepts across ML, DL, SLMs and LLMs. Definitions, practical examples, common confusions, and references. Choose Techniques under Primary topic to explore a curated selection of practical methods.`],safety:['OBSERVE · DISTINGUISH · VERIFY','Safety observatory.','Publicly reported incidents, controlled evaluations, misuse reports and mitigation updates. Read what happened, in which setting, and what the evidence does not establish.'],papers:['RESEARCH, IN CONTEXT','The reading desk.','A reviewed starter set plus a metadata-discovery pipeline. First publication and revision dates stay separate; an abstract review is not a full methods audit.'],playbooks:['START WITH A PROBLEM','From idea to first experiment.','20 editorial starting configurations. Each explains a plausible stack, the first step, what to test, and when the recommendation breaks down.'],queue:['DISCOVERY ≠ VERIFICATION','Review queue.','Automated discoveries are candidates, not verified alerts. They stay here until an editor checks the evidence, dates, setting and claim.']};
function filterDef(v){const rows=sets[v]||[];if(v==='technologies')return [['section','Section',unique(rows,'section')],['execution','Execution',unique(rows,'execution')],['evidence','Evidence',unique(rows,'evidence_status')]];if(v==='dictionary')return [['topic','Primary topic',['Techniques',...unique(rows,'topic')]],['level','Level',unique(rows,'level')],['tag','Field',unique(rows,'tags')]];if(v==='safety')return [['kind','Record type',unique(rows,'kind')],['tag','Safety topic',unique(rows,'tags')],['sort','Order',['Latest update','First disclosure','Title']]];if(v==='papers')return [['tag','Research topic',unique(rows,'tags')],['review','Review status',unique(rows,'review_status')],['sort','Order',['Newest first','Oldest first','Recently revised','Title']]];if(v==='playbooks')return [['tag','Field / problem',unique(rows,'tags')]];return [['source','Source',unique(rows,'source_id')]];}
function filtersHTML(v){return filterDef(v).map(([key,label,options])=>`<label>${label}<select data-filter="${key}" aria-label="${E(label)}">${key==='sort'?'':`<option value="">All ${E(label.toLowerCase())}</option>`}${options.map(x=>`<option value="${E(x)}" ${state[key]===x?'selected':''}>${E(x)}</option>`).join('')}</select></label>`).join('');}
function dictionaryMonthNotice(){
 conceptMonth=C.monthlyConceptAdditions(D.terms,D.publication);
 const {dates,label}=conceptMonth;
 const active=state.added==='this-month';
 const title=`New concepts in the last month (${dates.size.toLocaleString('en-US')})`;
 return `<section class="notice" aria-label="New concepts in the last month"><strong>${active?E(title):`<a href="#/dictionary?added=this-month">${E(title)} →</a>`}</strong> · ${E(label)}. Added to AI Updates, not necessarily new research.${active?' <a href="#/dictionary">Browse all concepts →</a>':''}</section>`;
}
function listPage(){const info=viewInfo[view];const desc=view==='papers'?`${sets.papers.length} indexed papers. `+info[2]:info[2];return head(info[0],info[1],desc,view==='safety'?'<a class="btn" href="#/queue">Review queue</a>':view==='technologies'&&!window.ATLAS_OFFLINE?'<a class="btn" href="technology/index.html">All profiles A–Z ↗</a>':view==='dictionary'?'<a class="btn" href="#/dictionary?topic=Techniques">Browse techniques →</a>':'')+(view==='safety'?`<div class="notice"><strong>Snapshot, not a live alert service.</strong> Primary sources checked ${date(D.meta.research_checked_on)}. New discoveries require review; reported events can predate disclosure by months. ${ext('https://www.aisi.gov.uk/blog/incident-report-unsanctioned-agent-behaviour-during-cyber-testing','Example primary disclosure')}</div>`:view==='papers'?'<div class="notice"><strong>Coverage is intentionally visible:</strong> 30 hand-curated seeds span 2016–2026. The collector can add metadata from overlapping arXiv queries, but it is not running in this snapshot. Conference and journal coverage is incomplete. <a href="#/sources">Collection status →</a></div>':'')+(view==='dictionary'?dictionaryMonthNotice():'')+`<section class="toolbar" aria-label="Search and filters"><div class="query-row"><input id="local-query" type="search" placeholder="${view==='technologies'?'Search tools, advantages, workloads…':view==='papers'?'Search titles, authors, research topics…':view==='safety'?'Search reports, behaviors, sources…':'Search this collection…'}" aria-label="Search ${E(labels[view])}" value="${E(state.q||'')}" autocomplete="off"><button class="btn" data-action="reset">Reset</button></div><div class="filter-row">${filtersHTML(view)}</div></section><div class="result-bar"><span id="result-count" aria-live="polite"></span><div class="result-actions"><button class="btn small" data-action="export-results">Export JSON</button>${view==='papers'?'<button class="btn small" data-action="export-bibtex">BibTeX</button>':'<button class="btn small" data-action="export-csv">CSV</button>'}</div></div><div id="collection"></div><div id="pagination"></div>`;}
function filterRows(){let rows=(sets[view]||[]).filter(r=>matches(r,state.q||''));if(view==='dictionary'&&state.added==='this-month')rows=rows.filter(r=>conceptMonth.dates.has(r.id));for(const key of ['section','execution','evidence','topic','level','tag','kind','review','source']){const val=state[key];if(!val)continue;const field={evidence:'evidence_status',review:'review_status',source:'source_id',tag:'tags'}[key]||key;rows=rows.filter(r=>key==='topic'&&view==='dictionary'&&val==='Techniques'?(TECHNIQUE_IDS.has(r.id)||r.topic==='Techniques'):Array.isArray(r[field])?r[field].includes(val):r[field]===val);}
 if(view==='papers'){if(state.sort==='Oldest first')rows=paperSort(rows).reverse();else if(state.sort==='Recently revised')rows=reportSort(rows);else if(state.sort==='Title')rows.sort((a,b)=>a.title.localeCompare(b.title));else rows=paperSort(rows);}else if(view==='safety'){if(state.sort==='First disclosure')rows=paperSort(rows);else if(state.sort==='Title')rows.sort((a,b)=>a.title.localeCompare(b.title));else rows=reportSort(rows);}else if(view==='dictionary'&&state.added==='this-month')rows.sort((a,b)=>C.relevance(b,state.q||'')-C.relevance(a,state.q||'')||conceptMonth.dates.get(b.id).localeCompare(conceptMonth.dates.get(a.id))||b.id.localeCompare(a.id));else rows.sort((a,b)=>C.relevance(b,state.q||'')-C.relevance(a,state.q||'')||a._title.localeCompare(b._title));return rows;}
function renderCollection(){if(!$('collection'))return;currentRows=filterRows();const total=currentRows.length,limit=view==='papers'?12:view==='dictionary'?18:12,pages=Math.max(1,Math.ceil(total/limit));const pn=Math.min(pages,Math.max(1,parseInt(state.page,10)||1));state.page=pn===1?'':String(pn);const start=(pn-1)*limit,rows=currentRows.slice(start,start+limit);$('result-count').innerHTML=`<strong>${total.toLocaleString()}</strong> ${view==='safety'?'report records':'results'}${total?` · ${start+1}–${Math.min(start+limit,total)}`:''}`;
 const render={technologies:techCard,dictionary:termCard,safety:alertCard,papers:paperRow,playbooks:playbookCard,queue:queueCard}[view];const cls=view==='papers'?'paper-list':view==='technologies'?'grid tech-grid':view==='playbooks'?'grid two':'grid';$('collection').className=cls;$('collection').innerHTML=rows.length?rows.map(render).join(''):empty(view==='queue'?'No pending discoveries.':view==='dictionary'&&state.added==='this-month'&&!conceptMonth.dates.size?'No concepts added in the last 30 days yet.':'No matches in this collection.',view==='queue'?'No pending discoveries are recorded. The source-health page preserves a failed manual collection attempt; an empty queue does not establish that no new papers or incidents exist.':'Try a broader keyword or remove a filter.',view==='queue'?'<a class="btn" href="#/sources">View source status</a>':'<button class="btn" data-action="reset">Clear filters</button>');$('pagination').innerHTML=pages>1?`<div class="pagination"><button class="btn" data-page="${pn-1}" ${pn===1?'disabled':''}>← Previous</button><span>Page ${pn} of ${pages}</span><button class="btn" data-page="${pn+1}" ${pn===pages?'disabled':''}>Next →</button></div>`:'';}
function comparePage(){const rows=notebook.compare.map(id=>byID.get(id)).filter(Boolean);const intro=head('SAME PROBLEM · DIFFERENT TRADEOFFS','Compare the options.','Choose up to three technologies. These are contextual comparisons, not a benchmark ranking.',`<a class="btn" href="#/technologies">Add technologies</a>${rows.length?'<button class="btn" data-action="clear-compare">Clear comparison</button>':''}`);if(!rows.length)return intro+empty('Start with two plausible options.','Use “Compare +” on a technology card, then come here to inspect the differences side by side.','<a class="btn primary" href="#/technologies">Browse technologies →</a>');const fields=[['What it is','what'],['Specific advantage','edge'],['Best-fit problems','best_for'],['Tradeoffs','watch_out'],['Execution','execution'],['Hardware / runtime','runtime'],['Access & license caveats','access'],['Test before choosing','test_before_choice'],['Evidence','evidence_status'],['Lifecycle','lifecycle'],['Alternatives','alternatives'],['Comparison basis','comparison_basis']];return intro+`<div class="compare-table-wrap" tabindex="0" role="region" aria-label="Technology comparison table"><table class="compare-table"><thead><tr><th scope="col">Decision dimension</th>${rows.map(r=>`<th scope="col"><h3><a href="${recordHref(r)}">${E(r.name)}</a></h3><button class="text-button" data-compare="${r.id}">Remove ×</button></th>`).join('')}</tr></thead><tbody>${fields.map(([label,key])=>`<tr><th scope="row">${label}</th>${rows.map(r=>`<td>${E(Array.isArray(r[key])?r[key].join(' · '):r[key]||'Not specified')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="notice">A claimed advantage is conditional on the workload, hardware and version. Run the stated validation experiment before adopting a stack.</div>`;}
function notebookPage(){const ids=[...new Set([...notebook.saved,...Object.keys(notebook.notes).filter(id=>notebook.notes[id])])],rows=ids.map(id=>byID.get(id)).filter(Boolean);return head('PERSONAL, BY DEFAULT','Your working notebook.',SHARED_HOST?'On GitHack, this notebook is session-only. Export a backup before closing or reloading. Do not enter sensitive information.':'Bookmarks and notes are stored only in this browser. They do not sync across devices and are not included in public exports of the catalog.',`<button class="btn" data-action="import-notebook">Import</button><button class="btn primary" data-action="export-notebook">Export backup</button>`)+(!persist?'<div class="notice">'+E(STORAGE_NOTICE)+'</div>':'')+(rows.length?`<div class="grid two">${rows.map(r=>`<article class="card"><div class="card-top">${pill(labels[r._type]||'Discovery','muted')}${saveButton(r)}</div><h3><a href="${recordHref(r)}">${E(r._title)}</a></h3>${notebook.notes[r.id]?`<div class="notebook-note">${E(notebook.notes[r.id])}</div>`:'<p class="notes-empty">No notes yet. Open the record to add one.</p>'}<div class="card-bottom" style="margin-top:16px"><span>${E(r.id)}</span><a href="${recordHref(r)}">Open & annotate ↗</a></div></article>`).join('')}</div>`:empty('A place for what matters to you.','Save a paper, tool, concept or safety report with the bookmark button. Add your notes in its detail panel.','<a class="btn" href="#/papers">Browse papers →</a>'))+`<div class="notice"><strong>Keep a backup:</strong> private browsing, browser resets or changing the site address can remove or separate this notebook. Import/export is the supported transfer path.</div>`;}
function sourcesPage(){const stats={core:D.technologies.filter(x=>/core/i.test(x.evidence_status)).length,partial:D.technologies.filter(x=>/partial/i.test(x.evidence_status)).length};stats.reference=D.technologies.length-stats.core-stats.partial;const health=D.sourceHealth||{};return head('TRANSPARENCY IS PART OF THE PRODUCT','Evidence, coverage, and freshness.','What is in the catalog, what has been checked, and what has not. A successful web-source review is not the same as a running ingestion service.',`<button class="btn" data-action="export-catalog">Export catalog JSON</button>`)+`<div class="grid two"><section class="section-box"><div class="eyebrow">COLLECTION STATUS</div><h3 style="margin-top:12px">Reviewed daily editions</h3><p>Seed research checked ${date(D.meta.research_checked_on)}. Original snapshot collector attempt: ${health.last_collection_run?E(health.last_collection_run):'never'}. Reviewed daily editions are published separately; the archive records actual edition dates, coverage and source failures. This website does not run a continuous crawler.</p><div class="head-actions"><a class="btn small" href="#/queue">Review queue · ${sets.queue.length}</a><a class="btn small" href="whats-new.html">Dated What’s New archive</a><button class="btn small" data-action="export-health">Export snapshot source health</button></div></section><section class="section-box"><div class="eyebrow">TECHNOLOGY EVIDENCE</div><h3 style="margin-top:12px">The original review labels are intact.</h3><p>Imported descriptions are not all independently verified. Advantages are editorial, conditional judgments—not head-to-head benchmark results.</p><div class="coverage-bars">${[[stats.core,'Core capability checked'],[stats.partial,'Partially reviewed'],[stats.reference,'Reference only']].map(([n,t])=>`<div class="coverage-bar"><span>${t}</span><div class="bar-track"><i style="width:${n/D.technologies.length*100}%"></i></div><b>${n}</b></div>`).join('')}</div></section></div><div class="section-heading"><h2>Source registry</h2><span class="count-badge">${D.sources.length} sources / query routes</span></div><div class="notice">Configuration and health labels below describe the prepared snapshot, not the daily editorial collector. Manual sources are not polled by this website. Reviewed daily coverage is recorded in the dated archive; no source can guarantee coverage of undisclosed incidents.</div><div class="stack">${D.sources.map(s=>{const h=health.sources?.[s.id];const stale=h?.last_success&&C.isStale(h.last_success,s.expected_interval_hours||24);return `<section class="source-row"><div><h3>${ext(s.homepage,s.name)}</h3><p>${E(s.mode)} · ${s.kind==='manual'?'not automated':'connector configured'}</p></div><div><p>${E(s.scope)}</p><p>${E(s.note)}</p>${s.query?`<details><summary style="font-size:10px;color:var(--accent)">View exact discovery query</summary><p style="overflow-wrap:anywhere">${E(s.query)}</p></details>`:''}</div><div class="status"><b>${E(h?.status||s.status)}${stale?' · stale':''}</b><br>Last attempt: ${E(h?.last_attempt||'Never')}<br>Last success: ${E(h?.last_success||'Never')}${h?.error?'<br>'+E(h.error):''}${h?.truncated?'<br>Result cap reached; coverage incomplete.':''}</div></section>`;}).join('')}</div><div class="section-heading"><h2>How to interpret a record</h2></div><div class="grid two"><section class="section-box"><h3>Evidence is not a binary badge.</h3><p><strong>Primary report reviewed</strong> means the source was read; it does not mean its claims were independently reproduced. <strong>Abstract reviewed</strong> means metadata and abstract only. <strong>Metadata only</strong> and <strong>Needs re-review</strong> mark automated or revised paper records.</p><p style="margin-top:12px">Real-world incident, misuse, controlled evaluation, research finding and mitigation update are different record types. Severity is not auto-scored. A developer’s account is labeled as such.</p></section><section class="section-box"><h3>What this collection misses.</h3><ul>${D.meta.source_limitations.map(x=>`<li>${E(x)}</li>`).join('')}</ul><p>Public availability does not establish peer review. The UI displays venue claims separately from editorial review. Paper metadata can change and sources can be corrected or withdrawn.</p></section></div><div class="section-heading"><h2>Original reference material</h2></div><section class="section-box"><p>The complete original workbooks and database bundle are retained, including all definitions, source registers, tags, learning paths, notes fields, and SQL examples. Downloads below work in the served app; use the source ZIP’s public/downloads folder when opening the standalone preview.</p><div class="head-actions"><a class="btn" href="downloads/AI_Technology_Hub.xlsx" data-original-file="AI_Technology_Hub.xlsx" download>Technology workbook ↓</a><a class="btn" href="downloads/ML_DL_SLM_LLM_Dictionary.xlsx" data-original-file="ML_DL_SLM_LLM_Dictionary.xlsx" download>Dictionary workbook ↓</a><a class="btn" href="downloads/atlas_catalog.sqlite" data-original-file="atlas_catalog.sqlite" download>SQLite database ↓</a><a class="btn" href="downloads/AI_Technology_Hub_Complete_Bundle.zip" data-original-file="AI_Technology_Hub_Complete_Bundle.zip" download>Original complete bundle ↓</a></div><p style="margin-top:16px">Technology links are on every profile. Dictionary source register: ${D.dictionarySources.length} references. <button class="text-button" data-action="export-sources">Export all reference registers</button></p></section><div class="section-heading"><h2>Publication integrity</h2></div><section class="section-box"><p>All five prepared catalogs are imported with every original field. This interface verifies SHA-256, byte counts, record counts and unique IDs before displaying them. Imported terms: ${D.terms.length.toLocaleString()}. Published term pages: ${D.publication.encyclopedia?.linked_term_count || 0}. Expanded guides: ${D.publication.encyclopedia?.detailed_page_count || 0}. <a href="publication.json">Inspect the pinned manifest</a>.</p></section><div class="notice"><strong>Privacy:</strong> no tracking, remote fonts, accounts, or paid API calls. Clicking a reference opens that external website. Personal notebook data is local to your browser; it is not shared through this app.</div>`;}
function searchPage(){const query=state.q||'';const matchesAll=all.filter(r=>r._type!=='queue'&&matches(r,query)).sort((a,b)=>C.relevance(b,query)-C.relevance(a,query)||a._title.localeCompare(b._title));return head('ONE QUERY · CONNECTED KNOWLEDGE','Search the whole atlas.',query?`${matchesAll.length.toLocaleString()} matches for “${query}”. Showing up to six per collection; open a collection to see all.`:'Search technologies, concepts, paper titles, authors, report summaries and playbooks.')+`<section class="toolbar"><div class="query-row"><input id="all-query" type="search" value="${E(query)}" aria-label="Search all collections" placeholder="Try: reward hacking, local inference, distillation…"><button class="btn primary" data-action="all-search">Search →</button></div></section>`+(query?['technologies','dictionary','safety','papers','playbooks'].map(v=>{const rows=matchesAll.filter(r=>r._type===v);if(!rows.length)return '';const render={technologies:techCard,dictionary:termCard,safety:alertCard,papers:paperRow,playbooks:playbookCard}[v];return `<section class="search-group"><div class="section-heading"><div><h2>${labels[v]}</h2><span class="count-badge">${rows.length}</span></div><a href="${href(v,{q:query})}">See all matches →</a></div><div class="${v==='papers'?'paper-list':'grid'}">${rows.slice(0,6).map(render).join('')}</div></section>`;}).join('')||empty('Nothing found.','Try fewer words or a broader concept.','<button class="btn" data-action="clear-search">Clear search</button>'):empty('Follow a concept across the stack.','A search for “monitoring” can connect tools, definitions, safety reports and research.'));}
function metaLine(k,v){return `<div class="meta-line"><b>${E(k)}</b><span>${E(v??'Not specified')}</span></div>`;}
function block(title,body,cls=''){return `<section class="detail-block ${cls}"><h3>${E(title)}</h3>${body}</section>`;}
function linksToIDs(ids,labelFn){return `<div class="link-cluster">${ids.map(id=>{const r=byID.get(id);return r?`<a href="${recordHref(r)}">${E(labelFn?labelFn(r):r._title)}</a>`:'';}).join('')}</div>`;}
// Long evidence prose is a reading notice, not a compact metadata label.
function hasEvidenceNotice(r){return r._type==='technologies'&&plainStatus(r).length>80;}
function recordBody(r){if(r._type==='technologies')return `<p class="lead">${E(r.what)}</p>${hasEvidenceNotice(r)?`<p class="record-evidence-notice">${E(plainStatus(r))}</p>`:''}<div class="detail-grid">${block('Where it has an edge','<p>'+E(r.edge)+'</p>','wide highlight')}${block('Best-fit problems','<p>'+E(r.best_for)+'</p>')}${block('Tradeoffs & cautions','<p>'+E(r.watch_out)+'</p>','caution')}${block('Test before choosing','<p>'+E(r.test_before_choice)+'</p>','wide')}${block('Execution & access',metaLine('Execution',r.execution)+metaLine('Runtime',r.runtime)+metaLine('Access / license',r.access)+metaLine('Complexity',r.complexity))}${block('Evidence & lifecycle',metaLine('Review',r.evidence_status)+metaLine('Reviewed on',r.reviewed_on||'Not reviewed this edition')+metaLine('Lifecycle',r.lifecycle)+`<p style="margin-top:10px">${E(r.comparison_basis)}</p>`)}${block('Alternatives',`<p>${E(r.alternatives.join(' · '))}</p>${linksToIDs(r.alternative_ids)}`)}${block('Concept connections',linksToIDs(r.concept_ids))}${block('Usage',chips(r.tags)+metaLine('Workflow stages',r.stages.join(' · '))+metaLine('Kind',r.kind)+metaLine('Keywords',r.keywords.join(' · ')),'wide')}${block('Official reference',ext(r.source_url,r.source_url),'wide')}${r.notes?block('Original catalog note','<p>'+E(r.notes)+'</p>','wide'):''}</div>`;
 if(r._type==='dictionary'){const refs=D.dictionarySources.filter(s=>r.source_ids.includes(s.id));const techs=sets.technologies.filter(t=>t.concept_ids.includes(r.id));return `<p class="lead">${E(r.definition)}</p><div class="detail-grid">${block('Concrete example','<p>'+E(r.example)+'</p>','highlight')}${block('Common confusion','<p>'+E(r.caveat)+'</p>','caution')}${block('Where it is used',chips(r.tags)+metaLine('Workflow stages',r.stages.join(' · '))+metaLine('Topic',r.topic)+metaLine('Learning level',r.level))}${block('Aliases & related concepts',`<p>${r.aliases.length?E(r.aliases.join(' · ')):'No separate aliases recorded.'}</p><div style="margin-top:14px">${linksToIDs(r.related_ids)}</div>`)}${techs.length?block('Technologies using this concept',linksToIDs(techs.map(x=>x.id)),'wide'):''}${block('References',refs.length?refs.map(s=>`<div class="source-link">${ext(s.url,s.title)}<small>${E(s.review_status)} · ${E(s.kind)}</small></div>`).join(''):ext(r.reference_url,r.reference_url),'wide')}${r.notes?block('Original catalog note','<p>'+E(r.notes)+'</p>','wide'):''}</div>`;}
 if(r._type==='safety')return `<p class="lead">${E(r.summary)}</p><div class="detail-grid">${block('Why it matters','<p>'+E(r.why_it_matters)+'</p>','wide highlight')}${block('What this does not establish','<p>'+E(r.caveat)+'</p>','wide caution')}${block('Setting & classification',metaLine('Record type',r.kind)+metaLine('Environment',r.environment)+metaLine('Publisher',r.publisher)+metaLine('Event date',r.event_date||'Not specified')+metaLine('Date precision',r.event_date_precision))}${block('Disclosure & review',metaLine('First disclosure / report date',date(r.published_at))+metaLine('Updated',date(r.updated_at))+metaLine('Cataloged',date(r.discovered_at))+metaLine('Source checked',date(r.reviewed_on))+`<p style="margin-top:10px">${E(r.review_scope)}</p>`)}${r.timeline.length?block('Timeline',`<div class="timeline">${r.timeline.map(t=>`<div><time>${E(date(t.date))}</time><p>${E(t.label)}</p></div>`).join('')}</div>`,'wide'):''}${block('Primary evidence',r.sources.map(s=>`<div class="source-link">${ext(s.url,s.label)}<small>${E(s.role)} · checked ${date(s.checked_on)}</small></div>`).join(''),'wide')}${r.related_paper_ids.length?block('Related research',linksToIDs(r.related_paper_ids),'wide'):''}</div>`;
 if(r._type==='papers')return `<p class="lead">${E(r.summary||'Metadata discovery only. No editorial summary or methods review has been completed.')}</p><div class="detail-grid">${block('Interpretation limit','<p>'+E(r.caveat||'This discovery has not yet been reviewed. Read the paper, its version history and evaluation setting before relying on the claims.')+'</p>','wide caution')}${block('Publication metadata',metaLine('First submission',date(r.published_at))+metaLine('Latest known revision',date(r.updated_at))+metaLine('Known version','v'+r.version)+metaLine('arXiv',r.arxiv_id)+metaLine('DOI',r.doi||'Not recorded')+metaLine('Publication status',r.publication_status)+metaLine('Date basis',r.date_basis))}${block('Editorial review',metaLine('Review status',r.review_status)+metaLine('Reviewed on',r.reviewed_on?date(r.reviewed_on):'Not yet reviewed')+metaLine('Indexed on',date(r.discovered_at))+metaLine('Withdrawn',r.withdrawn?'Yes':'Not flagged in this snapshot')+`<p style="margin-top:10px">${E(r.review_scope||'Metadata only; abstract and methods not reviewed.')}</p>`)}${block('Authors',`<p>${E(r.authors.join(', '))}${r.authors_complete===false?' et al. (list abbreviated)':''}</p>`,'wide')}${block('Read the source',ext(r.source_url,'Abstract & version history')+'<br>'+ext(r.pdf_url,'Full paper PDF')+'<p class="inline-hint">PDF links leave the app. No full-paper copy is hosted here.</p>','wide')}${r.history?.length?block('Tracked revisions',r.history.map(h=>`<p>${E(h.updated_at)} · v${E(h.version)}</p>`).join(''),'wide'):''}</div>`;
 if(r._type==='playbooks')return `<p class="lead">${E(r.problem)}</p><div class="detail-grid">${block('Candidate technologies',linksToIDs(r.technology_ids),'wide highlight')}${block('Why this starting stack','<p>'+E(r.rationale)+'</p>','wide')}${block('First step','<p>'+E(r.first_step)+'</p>')}${block('Validation plan','<p>'+E(r.validation)+'</p>')}${block('Where it breaks down','<p>'+E(r.caveat)+'</p>','wide caution')}${block('Status','<p>'+E(r.status)+'</p>','wide')}</div>`;
 return `<p class="lead">${E(r.summary||'Candidate discovered automatically. No incident classification or truth verification has been performed.')}</p><div class="detail-grid">${block('Review required','<p>This entry is deliberately outside the reviewed safety catalog. An editor must inspect the original evidence, identify duplicates and determine what kind of record it is.</p>','wide caution')}${block('Metadata',metaLine('Source',r.source_id)+metaLine('Publication date',r.published_at)+metaLine('Discovered',r.discovered_at)+ext(r.source_url,'Original source'),'wide')}</div>`;}
function openRecord(id, opener=document.activeElement){const r=byID.get(id);if(!r){toast('That record is not in this snapshot.');delete state.record;updateURL();return;}const focusWasInDialog=dialog.open && dialog.contains(document.activeElement);let actions=`<button class="btn" data-save="${r.id}">${notebook.saved.includes(id)?'Saved ✓':'Save to notebook'}</button>`;if(r._type==='technologies')actions+=`<button class="btn" data-compare="${id}">${notebook.compare.includes(id)?'Remove from comparison':'Compare +'}</button>`;if(r._type==='papers')actions+=`<button class="btn" data-bibtex="${id}">Download BibTeX</button>`;actions+=`<button class="btn" data-export-record="${id}">Export record</button><button class="btn" data-copy-link="${id}">Copy link</button>`;
 $('record-content').innerHTML=`<div class="dialog-head"><div><div class="eyebrow">${E(labels[r._type]||'Review queue')} · ${E(r.id)}</div><h2 id="record-title">${E(r._title)}</h2>${r._type==='safety'?reportPill(r.kind):hasEvidenceNotice(r)?'':pill(plainStatus(r),'muted')}</div><button class="icon-button" data-action="close-record" aria-label="Close record">✕</button></div><div class="dialog-body"><div class="dialog-actions">${actions}</div>${recordBody(r)}<section class="detail-block wide" style="margin-top:20px"><div class="notes-label"><h3 style="margin:0">Your notes</h3><small>Local to this browser</small></div><textarea id="record-notes" data-record="${id}" aria-label="Notes for ${E(r._title)}" maxlength="20000" placeholder="What matters for your project? What should you test?">${E(notebook.notes[id]||'')}</textarea><div class="notes-status" id="notes-status">${persist?'Edits save automatically in this browser.':E(STORAGE_NOTICE)}</div></section></div>`;if(focusWasInDialog && !dialog.contains(document.activeElement))dialog.querySelector('[data-action="close-record"]')?.focus({preventScroll:true});if(!dialog.open){recordReturnFocus=opener;dialog.showModal();}if(typeof resetSharedDialogReadingPosition==='function')resetSharedDialogReadingPosition(dialog);else dialog.scrollTop=0;}
function closeRecord(){
 delete state.record;updateURL();
 if(!dialog.open)return;
 dialog.close();
 const target=recordReturnFocus;
 recordReturnFocus=null;
 if(target?.isConnected && target!==document.body && !target.closest('[inert]'))target.focus({preventScroll:true});
 else $('main').focus({preventScroll:true});
}
let disposeGames = null;
let routeInitialized = false;
function route(){
  // Cancel pending input from the workspace being replaced.
  clearTimeout(timer);
  // Replacing #page detaches its focused control. Also announce a changed
  // workspace section by moving focus to the existing main landmark.
  const focusWasInPage = page.contains(document.activeElement);
  const focusedReset = focusWasInPage && document.activeElement.matches('[data-action="reset"]');
  const wasRecordOpen = dialog.open;
  // Hash navigation repaints the collection. Recover the same native link
  // by its destination and occurrence, including when a related record opens.
  const candidate = wasRecordOpen ? recordReturnFocus : document.activeElement;
  const openerLink = candidate && page.contains(candidate) && candidate.matches('a[href]') && (wasRecordOpen || candidate.hash === location.hash) ? candidate : null;
  const openerHref = openerLink?.getAttribute('href');
  const openerIndex = openerLink ? [...page.querySelectorAll('a[href]')].filter(link=>link.getAttribute('href')===openerHref).indexOf(openerLink) : -1;
  const previousView = view;
  const previousQuery = state.q || '';
  if(disposeGames){disposeGames();disposeGames=null;}
  parse();
  /* atlas-search-query-recovery:begin */
  if (typeof window.atlasSyncDiscoverSearchQuery === 'function') {
    window.atlasSyncDiscoverSearchQuery(view, state.q || '');
  } else if (view === 'search' && (!routeInitialized || previousView !== view || previousQuery !== (state.q || ''))) {
    // The catalog can still render without shared chrome. Restore the committed
    // query on arrival or route change, but preserve a draft on repeated renders.
    const field = $('global-query');
    if (field) field.value = state.q || '';
  }
  /* atlas-search-query-recovery:end */
  const changedSection = routeInitialized && previousView !== view;
  renderNav();
  const fromMobileNav = $('discover-mobile-nav').open;
  // Catalog hydration and redundant same-section renders are not navigation.
  // If a visitor opened the drawer while the async first render was pending,
  // do not close it or steal focus; only actual section changes dismiss it.
  const navigatedFromMobileNav = routeInitialized && fromMobileNav && changedSection;
  if (!fromMobileNav || navigatedFromMobileNav) closeMobileNavigation();
  if(view==='overview'){
    page.innerHTML=overview();
    if(typeof window.atlasRevealSelectedTopic==='function')
      window.atlasRevealSelectedTopic(page.querySelector('.discovery-topics'));
  }
  else if(view==='games'){page.innerHTML=window.AtlasGamesTab.html();disposeGames=window.AtlasGamesTab.mount(page.querySelector('.atlas-games'),D,{openConcept:openRecord});}
  else if(view==='compare')page.innerHTML=comparePage();
  else if(view==='saved')page.innerHTML=notebookPage();
  else if(view==='sources')page.innerHTML=sourcesPage();
  else if(view==='search')page.innerHTML=searchPage();
  else{page.innerHTML=listPage();renderCollection();}
  bindControls();
  if(view==='overview'&&!window.ATLAS_OFFLINE)void loadDailyPreview();
  const replacement = !changedSection && openerIndex >= 0 ? [...page.querySelectorAll('a[href]')].filter(link=>link.getAttribute('href')===openerHref)[openerIndex] : null;
  if(state.record){
    if(wasRecordOpen && openerIndex >= 0)recordReturnFocus=replacement;
    openRecord(state.record, replacement || document.activeElement);
  }else if(dialog.open){recordReturnFocus=null;dialog.close();}
  // The first hydrated render also replaces the script-free Discover links.
  // Recover focus if that replacement removed the visitor's active control.
  const focusMain = !state.record && (wasRecordOpen || navigatedFromMobileNav || changedSection || focusWasInPage);
  routeInitialized = true;
  // A same-section reset replaces its own control; mirror native catalogs by
  // returning focus to the persistent toolbar Reset, including empty results.
  const resetTarget = !state.record && !changedSection && !wasRecordOpen && focusedReset && page.querySelector('.toolbar [data-action="reset"]');
  if(resetTarget){resetTarget.focus();}
  else if(!state.record && wasRecordOpen && replacement){replacement.focus({preventScroll:true});}
  else if(focusMain){$('main').focus({preventScroll:true});$('main').scrollIntoView({block:'start'});}
}
function bindControls(){const local=$('local-query');if(local)local.addEventListener('input',()=>{clearTimeout(timer);const originRoute=location.hash.split('?')[0];timer=setTimeout(()=>{if(!local.isConnected||location.hash.split('?')[0]!==originRoute)return;state.q=local.value;state.page='';updateURL();renderCollection();},150);});document.querySelectorAll('[data-filter]').forEach(el=>el.addEventListener('change',()=>{state[el.dataset.filter]=el.value;state.page='';updateURL();renderCollection();}));const global=$('all-query');if(global)global.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();goto('search',{q:global.value.trim()});}});}
function download(filename,text,type='application/json'){const blob=new Blob([text],{type}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);}
function exportJSON(name,value){download(name+'.json',JSON.stringify(value,null,2));}
// A removal may replace the focused control. Keep the same record when a
// note remains, otherwise move to the adjacent removal or the empty-state link.
function renderRemovalPage(button, selector, render, fallback){
 const controls=[...page.querySelectorAll(selector)];
 const index=controls.indexOf(button);
 const restore=index>=0&&document.activeElement===button;
 const id=button.getAttribute(selector.slice(1,-1));
 page.innerHTML=render();
 if(!restore)return;
 const remaining=[...page.querySelectorAll(selector)];
 const target=remaining.find(el=>el.getAttribute(selector.slice(1,-1))===id)||remaining[Math.min(index,remaining.length-1)]||page.querySelector(fallback);
 target?.focus();
}
function refreshButtons(id){document.querySelectorAll(`[data-save="${id}"]`).forEach(b=>{const yes=notebook.saved.includes(id),r=byID.get(id);if(b.classList.contains('icon-button')){b.classList.toggle('saved',yes);b.setAttribute('aria-pressed',yes);b.setAttribute('aria-label',(yes?'Unsave ':'Save ')+r._title);b.title=yes?'Remove from notebook':'Save to notebook';}else b.textContent=yes?'Saved ✓':'Save to notebook';});document.querySelectorAll(`[data-compare="${id}"]`).forEach(b=>{if(b.closest('#compare-dock'))return;const yes=notebook.compare.includes(id);if(b.closest('#record-dialog'))b.textContent=yes?'Remove from comparison':'Compare +';else if(b.classList.contains('small')){b.textContent=yes?'Selected':'Compare +';b.classList.toggle('primary',yes);b.setAttribute('aria-pressed',yes);}});renderNav();}
document.addEventListener('click',async e=>{if(e.target.closest('.skip-link')){e.preventDefault();$('main').focus();$('main').scrollIntoView({block:'start'});return;}const original=e.target.closest('[data-original-file]');if(original&&window.ATLAS_OFFLINE){e.preventDefault();toast('Original downloads require the served edition. Catalog JSON exports work offline.');return;}if(original&&window.ATLAS_FILES?.[original.dataset.originalFile]){e.preventDefault();const file=window.ATLAS_FILES[original.dataset.originalFile],bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));download(original.dataset.originalFile,bytes,file.mime);return;}const b=e.target.closest('button,[data-action]');if(!b)return;
 if(b.dataset.save){const id=b.dataset.save;if(notebook.saved.includes(id))notebook.saved=notebook.saved.filter(x=>x!==id);else notebook.saved.push(id);saveNotebook();refreshButtons(id);if(view==='saved')renderRemovalPage(b,'[data-save]',notebookPage,'.empty a');return;}
 if(b.dataset.compare){const id=b.dataset.compare;if(notebook.compare.includes(id))notebook.compare=notebook.compare.filter(x=>x!==id);else if(notebook.compare.length<3)notebook.compare.push(id);else{toast('Compare up to three technologies. Remove one first.');return;}saveNotebook();refreshButtons(id);if(view==='compare')renderRemovalPage(b,'[data-compare]',comparePage,'.empty a');return;}
 if(b.dataset.go){goto(b.dataset.go,{tag:b.dataset.tag});return;}
 if(b.dataset.page){state.page=b.dataset.page;updateURL();renderCollection();if(typeof focusNewCollectionResult!=='function'||!focusNewCollectionResult($('collection'))){$('main').focus({preventScroll:true});$('main').scrollIntoView({block:'start'});}return;}
 if(b.dataset.bibtex){const r=byID.get(b.dataset.bibtex);download(r.id+'.bib',bibtex(r),'application/x-bibtex');return;}
 if(b.dataset.exportRecord){const r=byID.get(b.dataset.exportRecord);exportJSON(r.id,cleaned(r));return;}
 if(b.dataset.copyLink){const r=byID.get(b.dataset.copyLink),url=new URL(recordHref(r),location.href).href;try{await navigator.clipboard.writeText(url);toast(location.protocol==='file:'?'Local-file link copied; it is not a hosted share URL.':'Record link copied.');}catch{toast('Clipboard unavailable. The record URL is in the address bar.');}return;}
 switch(b.dataset.action){case'reset':state={};updateURL();route();break;case'close-record':closeRecord();break;case'clear-compare':notebook.compare=[];saveNotebook();route();break;case'export-results':exportJSON('atlas-'+view,currentRows.map(cleaned));break;case'export-csv':download('atlas-'+view+'.csv',csv(currentRows.map(cleaned)),'text/csv;charset=utf-8');break;case'export-bibtex':download('atlas-papers.bib',currentRows.map(bibtex).join('\n\n'),'application/x-bibtex');break;case'export-notebook':exportJSON('atlas-notebook',notebook);break;case'import-notebook':$('notebook-file').click();break;case'all-search':goto('search',{q:$('all-query').value.trim()});break;case'clear-search':goto('search');break;case'export-catalog':exportJSON('atlas-public-catalog',D);break;case'export-health':exportJSON('atlas-source-health',D.sourceHealth);break;case'export-sources':exportJSON('atlas-source-registers',{technology:D.technologySources,dictionary:D.dictionarySources,discovery:D.sources});break;}
});
document.addEventListener('input',e=>{if(e.target.id==='record-notes'){const id=e.target.dataset.record;notebook.notes[id]=e.target.value;const ok=saveNotebook();$('notes-status').textContent=ok?'Saved in this browser.':'Not persisted. Export a backup before closing.';}});
$('notebook-file').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>10*1024*1024)throw new Error('Notebook file exceeds 10 MB.');const incoming=C.validateNotebook(JSON.parse(await file.text()),validIDs);notebook.saved=[...new Set([...notebook.saved,...incoming.saved])];notebook.notes={...notebook.notes,...incoming.notes};if(incoming.compare.length)notebook.compare=incoming.compare;saveNotebook();route();toast('Notebook merged. Imported notes replace notes for the same record.');}catch(err){toast('Import failed: '+err.message);}finally{e.target.value='';}});
// Keep the off-canvas navigation out of the keyboard order when closed, and modal while open.
function setMobileNavOpen(open,restoreFocus=false){
 const details=$('discover-mobile-nav'),wasOpen=details.open;
 details.open=!!open;
 // Release background inertness before routing focuses the newly visible main.
 if(typeof syncSharedDrawerIsolation==='function')syncSharedDrawerIsolation();
 if(!open&&restoreFocus&&wasOpen)details.querySelector('summary')?.focus();
}
function closeMobileNavigation(restoreFocus=false){setMobileNavOpen(false,restoreFocus);}
// The shared native drawer uses site-theme.js for Escape, focus containment,
// background inertness, outside dismissal and orientation changes.
dialog.addEventListener('cancel',e=>{e.preventDefault();closeRecord();});
if(typeof bindSharedDialogBackdrop==='function')bindSharedDialogBackdrop(dialog,closeRecord);
else dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeRecord();}});
window.addEventListener('hashchange',route);route();
// Finish a slash-to-search journey only after catalog hydration. Consume the
// one-shot hint on any arrival so a later unrelated visit cannot steal focus.
try {
  const shortcutFocus = sessionStorage.getItem('atlas.searchShortcutPending') === '1';
  sessionStorage.removeItem('atlas.searchShortcutPending');
  if (shortcutFocus && view === 'search') $('global-query').focus({preventScroll:true});
} catch (_) { /* Restricted storage does not block searching. */ }
})();
