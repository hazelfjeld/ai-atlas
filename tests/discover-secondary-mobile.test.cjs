'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const shared=fs.readFileSync(path.join(root,'site-theme.js'),'utf8');
const offline=fs.readFileSync(path.join(root,'downloads/Atlas_Demo_Offline.html'),'utf8');

const sectionNames={overview:'Discover',dictionary:'Concept dictionary',
  technologies:'Technology profiles',games:'Games',safety:'Safety observatory',
  papers:'Research library',compare:'Compare tools',saved:'Your notebook',
  sources:'Sources & coverage'};
function navLink(href,key){
  const attrs=new Map([['href',href]]);
  return {dataset:{view:key},textContent:sectionNames[key],classList:{toggle(){}},
    querySelector:selector=>selector==='span:not(.nav-count)'?{textContent:sectionNames[key]}:null,
    getAttribute:name=>attrs.get(name)??null,
    setAttribute:(name,value)=>attrs.set(name,value),
    removeAttribute:name=>attrs.delete(name),
    current:()=>attrs.get('aria-current')==='page'};
}

test('Discover nested mobile More reflects the selected secondary workspace',()=>{
  const start=app.indexOf('function renderNav(){');
  const end=app.indexOf('\nfunction renderDock(){',start);
  assert.ok(start>=0&&end>start);
  const sections=['overview','dictionary','technologies','games','safety','papers','compare','saved','sources'];
  const desktop=sections.map(s=>navLink('#/'+s,s));
  const mobile=sections.map(s=>navLink(s==='papers'?'research.html':'#/'+s,s));
  const syncStart=shared.indexOf('function syncDiscoverMobileSelection(');
  const syncEnd=shared.indexOf('\nif (typeof window !== \'undefined\') window.atlasSyncDiscoverMobileSelection',syncStart);
  assert.ok(syncStart>=0&&syncEnd>syncStart,'use real shared mobile selector, not a mock');
  const sync=vm.runInNewContext('('+shared.slice(syncStart,syncEnd)+')');
  const disclosureStart=shared.indexOf('function syncAutomaticDisclosure(');
  const disclosureEnd=shared.indexOf("\nif (typeof window !== 'undefined') window.atlasSyncAutomaticDisclosure",disclosureStart);
  assert.ok(disclosureStart>=0&&disclosureEnd>disclosureStart,'use real shared disclosure ownership');
  const syncDisclosure=vm.runInNewContext('('+shared.slice(disclosureStart,disclosureEnd)+')');
  const syncContext=vm.runInNewContext(shared.split('/* atlas-shared-workspace-context:begin */')[1].split('/* atlas-shared-workspace-context:end */')[0]+'\nsyncSharedWorkspaceContext');
  const more={open:false,dataset:{},querySelector:()=>mobile.slice(4).find(a=>a.current())||null};
  const desktopMore={open:false,dataset:{},querySelector:()=>desktop.slice(4).find(a=>a.current())||null};
  const rail={querySelectorAll:()=>desktop,querySelector:selector=>{
    const active=desktop.find(a=>a.current())||null;
    return selector.includes('span:not(.nav-count)')?active?.querySelector('span:not(.nav-count)'):active;
  }};
  const menuAttrs=new Map();
  const menuToggle={setAttribute:(key,val)=>menuAttrs.set(key,val),
    getAttribute:key=>menuAttrs.get(key)||null};
  const headerAttrs=new Map();
  const mobileHeading={dataset:{},
    setAttribute:(key,val)=>headerAttrs.set(key,val),
    getAttribute:key=>headerAttrs.get(key)||null,
    querySelector:()=>menuToggle};
  const elements={navigation:rail,'discover-mobile-nav':{querySelectorAll:()=>mobile},
    'additional-navigation':desktopMore,breadcrumb:{textContent:''},
    'snapshot-date':{textContent:''}};
  const context={document:{title:'',querySelectorAll:()=>mobile,
      getElementById:id=>elements[id]||null,
      querySelector:selector=>selector==='.discover-mobile-chrome'?mobileHeading:more},
    window:{ATLAS_OFFLINE:false,atlasSyncDiscoverMobileSelection:sync,atlasSyncAutomaticDisclosure:syncDisclosure,atlasSyncSharedWorkspaceContext:syncContext},$:name=>elements[name],
    sets:{},notebook:{saved:[]},labels:Object.fromEntries(sections.map(s=>[s,s])),
    view:'overview',D:{meta:{research_checked_on:'2026-11-01'}},date:x=>x,renderDock(){}};
  vm.runInNewContext(app.slice(start,end),context);
  for(const section of ['safety','papers','compare','saved','sources']){
    context.view=section;
    context.renderNav();
    assert.equal(mobile.filter(a=>a.current()).length,1,section);
    const expectedHref=section==='papers'?'research.html':'#/'+section;
    assert.equal(mobile.find(a=>a.getAttribute('href')===expectedHref).current(),true,section);
    assert.equal(more.open,true,section+' is visible within More');
    assert.equal(desktopMore.open,true,section+' is visible in desktop More');
    assert.equal(mobileHeading.dataset.pageLabel,sectionNames[section]);
    assert.equal(elements.breadcrumb.textContent,sectionNames[section], 'visible shared topbar follows SPA routing');
    assert.equal(context.document.title,sectionNames[section]+' · AI Updates','browser title uses the same canonical name');
    assert.equal(mobileHeading.getAttribute('aria-label'),'AI Updates mobile header · '+sectionNames[section]);
    assert.equal(menuToggle.getAttribute('aria-label'),'Toggle navigation · '+sectionNames[section]);
  }
  context.view='overview';context.renderNav();
  assert.equal(mobile.filter(a=>a.current()).length,1,'No stale secondary state');
  assert.equal(mobile[0].current(),true);
  assert.equal(more.open,false,'Auto-opened mobile disclosure closes on primary navigation');
  assert.equal(desktopMore.open,false,'Auto-opened desktop disclosure closes on primary navigation');
  assert.equal(menuToggle.getAttribute('aria-label'),'Toggle navigation · Discover');
  assert.equal(elements.breadcrumb.textContent,'Discover', 'return navigation restores the visible header');
  // User-expanded disclosures must stay open across primary hash changes.
  more.open=true;desktopMore.open=true;
  context.view='dictionary';context.renderNav();
  assert.equal(more.open,true,'Manual mobile expansion preserved');
  assert.equal(desktopMore.open,true,'Manual desktop expansion preserved');
});

test('async Discover hydration preserves an already-open drawer and desktop rail focus',()=>{
  // Initial catalogue hydration may finish after a visitor opens navigation.
  // Redundant initial/same-section routes must not close that menu or move focus.
  assert.match(app,/const navigatedFromMobileNav = routeInitialized && fromMobileNav && changedSection;/);
  assert.match(app,/if \(!fromMobileNav \|\| navigatedFromMobileNav\) closeMobileNavigation\(\);/);
  assert.match(app,/const focusMain = !state\.record && \(wasRecordOpen \|\| navigatedFromMobileNav \|\| changedSection/);
  const start=app.indexOf('function route(){');
  const end=app.indexOf('\nfunction bindControls(){',start);
  assert.ok(start>=0&&end>start);
  assert.ok(offline.includes(app.slice(start,end)),'offline retains the exact focus-safe route');
});

test('single-file fallback embeds the shared navigation implementation',()=>{
  const start=app.indexOf('function renderNav(){');
  const end=app.indexOf('\nfunction renderDock(){',start);
  assert.ok(offline.includes(app.slice(start,end)));
});


test('single-file navigation resolves the real daily archive rather than a nonexistent local sibling', () => {
  const generator = fs.readFileSync(path.join(root, 'scripts/build_offline.py'), 'utf8');
  assert.match(generator, /html = html\.replace\('href="whats-new\.html"'/);
  assert.equal((offline.match(/href="whats-new\.html"/g) || []).length, 0,
    'standalone archive route cannot resolve from a downloaded HTML file');
  const online = 'href="https://aiupdates.app/whats-new.html" title="Online daily archive; internet required"';
  assert.ok((offline.split(online).length - 1) >= 3, 'same primary archive route on mobile/desktop');
  assert.match(offline, /id="global-search" role="search"/, 'offline keeps its functional local search form');
  assert.match(offline, /href="#\/games"/, 'offline games still point to the real local route');
});

test('offline Discover story cards open their bundled catalog records, not missing downloaded siblings', () => {
  const discover = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const generator = fs.readFileSync(path.join(root, 'scripts/build_offline.py'), 'utf8');
  assert.match(generator, /def local_record_link\(match\):/);
  const hostedLinks = [...discover.matchAll(/href="(terms|technology)\/((?:MLD|TECH)-[0-9]{4})-[^"]+\.html"/g)];
  assert.ok(hostedLinks.length >= 7, 'Discover retains its human-readable featured record links');
  const counts = new Map();
  for (const [, family, recordId] of hostedLinks) {
    const route = '#/' + (family === 'terms' ? 'dictionary' : 'technologies') + '?record=' + recordId;
    counts.set(route, (counts.get(route) || 0) + 1);
  }
  for (const [route, count] of counts) {
    assert.equal(offline.split('href="' + route + '"').length - 1, count,
      'offline cards route to the existing local dialog: ' + route);
  }
  assert.doesNotMatch(offline, /href="(?:terms|technology)\//,
    'a downloaded HTML file must not navigate to nonexistent downloaded detail pages');
});

test('single-file chrome bundles its favicon and does not offer broken local re-download links', () => {
  const favicon = fs.readFileSync(path.join(root, 'favicon.svg')).toString('base64');
  const icon = 'href="data:image/svg+xml;base64,' + favicon + '" type="image/svg+xml"';
  assert.equal(offline.split(icon).length - 1, 1,
    'the original site mark must resolve in a downloaded standalone file');
  assert.equal(offline.includes('href="favicon.svg"'), false,
    'a downloaded file has no sibling favicon.svg');
  const redownload = 'href="https://aiupdates.app/downloads/Atlas_Demo_Offline.html" download title="Online re-download; internet required"';
  assert.equal(offline.split(redownload).length - 1, 2,
    'desktop and mobile secondary navigation must be honest about needing internet');
  assert.equal(offline.includes('href="downloads/Atlas_Demo_Offline.html"'), false,
    'a downloaded file has no nested downloads directory');
});


test('Discover desktop route title uses the same existing shared title class as native pages', () => {
  const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const title = '<span class="breadcrumb site-mobile-chrome__title" id="breadcrumb"><span class="atlas-hash-context"><span class="atlas-hash-default">Discover</span>';
  for (const html of [index, offline]) {
    assert.equal(html.split(title).length - 1, 1, 'one shared desktop title with its real default name');
    assert.match(html, /id="breadcrumb"><span class="atlas-hash-context">[\s\S]*?<span data-atlas-hash-context="dictionary terms">Concept dictionary<\/span>/,
      'the shared title also carries the native dictionary and alias context');
  }
  assert.ok(app.includes("$('breadcrumb').textContent=currentName"));
});
