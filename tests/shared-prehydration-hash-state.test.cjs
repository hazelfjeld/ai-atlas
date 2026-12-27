'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const source = read('site-theme.js');
const block = source.split('/* atlas-prehydration-section-state:begin */')[1]
  ?.split('/* atlas-prehydration-section-state:end */')[0];
// Prehydration now depends on the actual parser-loaded resource-error handler.
// Execute both production blocks in their original order, not a stubbed flag.
const recovery = source.split('/* atlas-discover-script-recovery:begin */')[1]
  ?.split('/* atlas-discover-script-recovery:end */')[0];
function makeLink(key, label, secondary = false) {
  const attrs = new Map([['href', '#/' + key]]);
  const classes = new Set();
  const alias = read('index.html').match(new RegExp('data-view="' + key +
    '"[^>]*data-view-aliases="([^"]+)"'))?.[1] || '';
  return {
    dataset: {view: key, viewAliases: alias}, attrs, classes,
    textContent: label,
    classList: {toggle(name, selected) { if (selected) classes.add(name); else classes.delete(name); }},
    getAttribute(name) { return attrs.get(name); },
    setAttribute(name, value) { attrs.set(name, value); },
    removeAttribute(name) { attrs.delete(name); },
    closest(name) { return secondary && name === 'details.nav-more' ? {} : null; },
    querySelector(name) { return name === 'span:not(.nav-count)' ? {textContent: label} : null; },
  };
}
function exercise(hash, failedResource) {
  const labels = [['overview','Discover'],['dictionary','Concept dictionary'],
    ['technologies','Technology profiles'],['games','Games'],
    ['papers','Research library'],['safety','Safety observatory'],
    ['sources','Sources & coverage']];
  const links = labels.map(([key,label])=>makeLink(key,label,['papers','safety'].includes(key)));
  const mobile = labels.map(([key,label])=>{
    const link=makeLink(key,label);
    if(key==='papers') link.setAttribute('href','research.html');
    return link;
  });
  links[0].setAttribute('aria-current','page');
  mobile[0].setAttribute('aria-current','page');
  const mainMore = {open:false,dataset:{}};
  const mobileMore = {open:false,dataset:{}};
  const toggleAttrs = new Map();
  const toggle = {setAttribute(k,v){toggleAttrs.set(k,v);}};
  const nav = {querySelectorAll(selector) {
    assert.equal(selector,'a[data-view]');return links;
  }};
  const drawer = {
    querySelectorAll(selector){
      assert.equal(selector,'.site-mobile-chrome__menu a[href]:not(.site-mobile-chrome__brand)');
      return mobile;
    },
    querySelector(selector){
      if(selector==='details.site-mobile-chrome__more')return mobileMore;
      if(selector===':scope > summary')return toggle;
      return null;
    },
  };
  const title = {textContent:'Discover'};
  const header = {dataset:{pageLabel:'Discover'},setAttribute(k,v){this[k]=v;}};
  let cleared=0;
  const page = {
    querySelector(selector){return selector==='.discover-heading'?{}:null;},
    replaceChildren(){cleared++;},
  };
  const nodes = {'navigation':nav,'discover-mobile-nav':drawer,
    'additional-navigation':mainMore,'breadcrumb':title,'page':page,
    'catalog-loading':{}, 'global-query':{getAttribute(name){return name==='aria-label'?'Search AI Updates':null;}}};
  let callback, earlyClick, hashchange, resourceError;
  const location = {hash};
  const window = {location, addEventListener(event, fn) {
    assert.equal(event, 'hashchange');
    hashchange = fn;
  }};
  const document = {
    addEventListener(event,fn,capture){
      if(event==='error') {
        assert.equal(capture,true,'resource errors must be captured before DOMContentLoaded');
        resourceError=fn;
      }
      else if(event==='DOMContentLoaded') callback=fn;
      else if(event==='click') earlyClick=fn;
      else assert.fail('unexpected event listener: '+event);
    },
    getElementById(id){return nodes[id]||null;},
    querySelector(selector){return selector==='.discover-mobile-chrome'?header:null;},
  };
  assert.ok(recovery,'locate actual Discover script recovery block');
  vm.runInNewContext(recovery+'\n'+source.split('/* atlas-shared-workspace-context:begin */')[1].split('/* atlas-shared-workspace-context:end */')[0]+'\n'+block,{window,document,URLSearchParams});
  assert.equal(typeof resourceError,'function');
  if (failedResource) resourceError({target:failedResource});
  assert.equal(typeof callback,'function');
  callback();
  return {links,mobile,mainMore,mobileMore,title,header,toggleAttrs,cleared,earlyClick,document,
    searchField:nodes['global-query'], syncSearch:window.atlasSyncDiscoverSearchQuery,
    syncDisclosure:window.atlasSyncAutomaticDisclosure,
    navigate(hash) {location.hash = hash; hashchange();},
    finishLoading() {delete nodes['catalog-loading'];}};
}
test('deep-link prehydration uses the canonical primary or secondary rail and real mobile title', () => {
  assert.ok(block);
  const secondary=exercise('#/papers?topic=safety');
  assert.equal(secondary.links.filter(x=>x.attrs.get('aria-current')==='page').length,1);
  assert.equal(secondary.links.find(x=>x.dataset.view==='papers').attrs.get('aria-current'),'page');
  assert.equal(secondary.mobile.find(x=>x.dataset.view==='papers').attrs.get('aria-current'),'page');
  assert.equal(secondary.links[0].attrs.has('aria-current'),false);
  assert.equal(secondary.title.textContent,'Research library');
  assert.equal(secondary.header.dataset.pageLabel,'Research library');
  assert.equal(secondary.toggleAttrs.get('aria-label'),'Toggle navigation · Research library');
  assert.equal(secondary.mainMore.open,true);
  assert.equal(secondary.mobileMore.open,true);
  assert.equal(secondary.mainMore.dataset.atlasAutoOpened,'true');
  assert.equal(secondary.cleared,1);
  const primary=exercise('#/dictionary');
  assert.equal(primary.links.find(x=>x.dataset.view==='dictionary').attrs.get('aria-current'),'page');
  assert.equal(primary.mainMore.open,false);
  assert.equal(primary.cleared,1);
  const overview=exercise('#/overview?topic=research');
  assert.equal(overview.title.textContent,'Discover');
  assert.equal(overview.cleared,0);
  const unknown=exercise('#/unrecognized');
  assert.equal(unknown.links[0].attrs.get('aria-current'),'page');
  assert.equal(unknown.cleared,0);
});
test('an unrelated resource error does not disrupt early navigation or search', () => {
  for (const [tagName, src] of [['SCRIPT','catalog-loader.js'],['IMG','app.js']]) {
    const state=exercise('#/search?q=agent', {tagName,getAttribute(name) {
      assert.equal(name,'src'); return src;
    }});
    assert.equal(state.searchField.value,'agent');
    assert.equal(state.title.textContent,'Search AI Updates');
    state.navigate('#/papers');
    assert.equal(state.title.textContent,'Research library');
    assert.equal(state.mobile.find(link=>link.dataset.view==='papers').attrs.get('aria-current'),'page');
  }
});

test('native Research entry remains current when its canonical mobile href differs from the hash rail', () => {
  const state=exercise('#/papers');
  const research=state.mobile.find(link=>link.textContent==='Research library');
  assert.equal(research.getAttribute('href'), 'research.html');
  assert.equal(research.getAttribute('aria-current'), 'page');
  assert.equal(state.mobile.filter(link=>link.attrs.has('aria-current')).length,1);
  state.navigate('#/safety');
  assert.equal(research.attrs.has('aria-current'),false);
  state.navigate('#/papers');
  assert.equal(research.getAttribute('aria-current'),'page');
  state.navigate('#/overview');
  assert.equal(research.attrs.has('aria-current'),false);
  assert.equal(state.mobile.filter(link=>link.attrs.has('aria-current')).length,1);
  assert.match(read('app.js'), /if \(window\.atlasSyncDiscoverMobileSelection\) \{\s*window\.atlasSyncDiscoverMobileSelection\(mobileNav, current\);/,
    'hydrated navigation must reuse the same shared selector');
});

test('review queue has correct shared navigation context before catalog hydration', () => {
  const state = exercise('#/queue');
  assert.equal(state.links.filter(link => link.attrs.has('aria-current')).length, 0,
    'a non-tabbed workspace must not announce Discover as current');
  assert.equal(state.mobile.filter(link => link.attrs.has('aria-current')).length, 0);
  assert.equal(state.title.textContent, 'Review queue');
  assert.equal(state.header.dataset.pageLabel, 'Review queue');
  assert.equal(state.toggleAttrs.get('aria-label'), 'Toggle navigation · Review queue');
  assert.equal(state.cleared, 1, 'remove the unrelated Discover teaser');
  assert.equal(state.mainMore.open, false);
  assert.equal(state.mobileMore.open, false);
  assert.ok(read('index.html').includes('id="/queue"><div role="heading" aria-level="1" aria-current="location">Review queue</div>'),
    'script-free destination and hydrated workspace keep the same label');
  state.navigate('#/safety');
  assert.equal(state.links.find(link => link.dataset.view === 'safety').attrs.get('aria-current'), 'page');
  assert.equal(state.header.dataset.pageLabel, 'Safety observatory');
  state.navigate('#/queue');
  assert.equal(state.links.filter(link => link.attrs.has('aria-current')).length, 0);
  assert.equal(state.mainMore.open, false, 'auto-opened secondary rail collapses on queue');
  assert.equal(state.header.dataset.pageLabel, 'Review queue');
  state.navigate('#/overview');
  assert.equal(state.links[0].attrs.get('aria-current'), 'page');
  assert.equal(state.header.dataset.pageLabel, 'Discover');
});

test('cross-page search opens the real search workspace before catalog hydration', () => {
  const state = exercise('#/search?q=reward%20hacking');
  // The global search is a workspace, not a fake eighth primary rail tab.
  assert.equal(state.links.filter(link=>link.attrs.has('aria-current')).length, 0);
  assert.equal(state.mobile.filter(link=>link.attrs.has('aria-current')).length, 0);
  assert.equal(state.title.textContent, 'Search AI Updates');
  assert.equal(state.header.dataset.pageLabel, 'Search AI Updates');
  assert.equal(state.toggleAttrs.get('aria-label'), 'Toggle navigation · Search AI Updates');
  assert.equal(state.mainMore.open, false);
  assert.equal(state.mobileMore.open, false);
  assert.equal(state.cleared, 1, 'old Discover teaser must not flash on direct search');
  assert.ok(read('research.html').includes('href="terms/index.html" data-search-route="index.html#/search"'),
    'standalone Research really routes into this live search workspace');
  assert.ok(read('technology/TECH-0303-tohoku-aisin-16-nm-stt-mram-edge-ai-soc.html')
    .includes('href="../terms/index.html" data-search-route="../index.html#/search"'),
    'nested technology pages use the same functional search destination');
});


test('shared rails follow rapid hash navigation while the catalog is still loading', () => {
  const state = exercise('#/overview');
  state.navigate('#/safety');
  assert.equal(state.title.textContent, 'Safety observatory');
  assert.equal(state.links.find(x => x.dataset.view === 'safety').attrs.get('aria-current'), 'page');
  assert.equal(state.mobile.find(x => x.dataset.view === 'safety').attrs.get('aria-current'), 'page');
  assert.equal(state.mainMore.open, true);
  assert.equal(state.mobileMore.open, true);
  state.navigate('#/dictionary');
  assert.equal(state.title.textContent, 'Concept dictionary');
  assert.equal(state.mainMore.open, false, 'only the auto-opened disclosure closes');
  assert.equal(state.mobileMore.open, false);
  state.navigate('#/search?q=agent');
  assert.equal(state.title.textContent, 'Search AI Updates');
  assert.equal(state.links.filter(x => x.attrs.has('aria-current')).length, 0);
  state.navigate('#/papers');
  state.earlyClick({target:{closest() {return {parentElement:state.mainMore};}}});
  state.mainMore.open = false;
  state.navigate('#/overview');
  assert.equal(state.mainMore.open, false, 'manual disclosure ownership survives another hash');
  const before = state.title.textContent;
  state.finishLoading();
  state.navigate('#/safety');
  assert.equal(state.title.textContent, before, 'hydrated router owns navigation afterward');
});

test('manual More disclosure ownership is available before catalog hydration', () => {
  const result=exercise('#/safety');
  assert.equal(typeof result.earlyClick,'function');
  assert.equal(result.mainMore.dataset.atlasAutoOpened,'true');
  assert.equal(result.mobileMore.dataset.atlasAutoOpened,'true');
  // A normal link click must not forfeit ownership of an auto-opened menu.
  result.earlyClick({target:{closest(){return null;}}});
  assert.equal(result.mainMore.dataset.atlasAutoOpened,'true');
  // Both pointer and keyboard summary activation generate a click.
  for (const details of [result.mobileMore,result.mainMore]) {
    result.earlyClick({target:{closest(selector){
      assert.match(selector, /additional-navigation/);
      assert.match(selector, /site-mobile-chrome__more/);
      return {parentElement:details};
    }}});
    assert.equal(Object.hasOwn(details.dataset,'atlasAutoOpened'),false);
    assert.equal(details.dataset.atlasManualTouched,'true');
  }
  assert.equal((read('app.js').match(/document.addEventListener\('click', event => \{/g)||[]).length,0);
});
test('first-paint hash fix is exactly shared in the offline demo and does not duplicate chrome', () => {
  const offline=read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes('/* atlas-prehydration-section-state:begin */'+block+
    '/* atlas-prehydration-section-state:end */'));
  assert.ok(offline.includes('/* atlas-discover-script-recovery:begin */'+recovery+
    '/* atlas-discover-script-recovery:end */'));
  assert.equal(source.split('/* atlas-prehydration-section-state:begin */').length-1,1);
  assert.equal((read('index.html').match(/id="navigation"/g)||[]).length,1);
  assert.equal((read('index.html').match(/id="discover-mobile-nav"/g)||[]).length,1);
});

test('manual More choice survives catalog hydration and leaving a secondary route', () => {
  const app = read('app.js');
  const state = exercise('#/safety');
  const sync = state.syncDisclosure;
  assert.equal(typeof sync, 'function');
  assert.ok(app.includes('const syncAutomaticDisclosure=window.atlasSyncAutomaticDisclosure;'),
    'hydrated navigation uses the actual parser-loaded ownership helper');
  const menu = state.mobileMore;
  assert.equal(menu.dataset.atlasAutoOpened, 'true');
  menu.open = false;
  state.earlyClick({target:{closest(){return {parentElement:menu};}}});
  sync(menu, true);
  assert.equal(menu.open, false, 'hydration cannot undo an intentional close');
  menu.open = true;
  sync(menu, false);
  assert.equal(menu.open, true, 'a deliberate re-open persists after primary navigation');
  const untouched = {open:true, dataset:{atlasAutoOpened:'true'}};
  sync(untouched, false);
  assert.equal(untouched.open, false, 'automatic expansions still collapse');
  assert.equal(untouched.dataset.atlasAutoOpened, undefined);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(
    "if (selected && !disclosure.open && disclosure.dataset.atlasManualTouched !== 'true') {"));
});

test('canonical legacy hashes and unknown routes stay in sync before and after hydration', () => {
  for (const [alias, section, title] of [
    ['terms', 'dictionary', 'Concept dictionary'],
    ['alerts', 'safety', 'Safety observatory'],
    ['coverage', 'sources', 'Sources & coverage'],
  ]) {
    const state = exercise('#/' + alias + '?topic=research');
    assert.equal(state.links.find(link => link.dataset.view === section)
      .attrs.get('aria-current'), 'page', alias + ': desktop rail');
    assert.equal(state.mobile.find(link => link.dataset.view === section)
      .attrs.get('aria-current'), 'page', alias + ': mobile rail');
    assert.equal(state.title.textContent, title, alias + ': workspace title');
    assert.equal(state.links.filter(link => link.attrs.has('aria-current')).length, 1);
  }
  const state = exercise('#/safety');
  state.navigate('#/not-a-workspace');
  assert.equal(state.title.textContent, 'Discover');
  assert.equal(state.links.find(link => link.dataset.view === 'overview')
    .attrs.get('aria-current'), 'page', 'invalid hash resets to Discover');
  assert.equal(state.mainMore.open, false);
  assert.equal(state.mobileMore.open, false);
  const app = read('app.js');
  const parse = app.split('\n').find(line => line.startsWith('function parse(){'));
  assert.ok(parse?.includes('a[data-view-aliases]'), 'hydrated router reads canonical alias attributes');
  for (const [hash, expected] of [
    ['#/terms', 'dictionary'], ['#/alerts?topic=alignment', 'safety'],
    ['#/coverage', 'sources'], ['#/not-a-workspace', 'overview'],
  ]) {
    const context = {
      location: {hash}, URLSearchParams, labels: {
        overview: 'Discover', dictionary: 'Concept dictionary',
        safety: 'Safety observatory', sources: 'Sources & coverage'
      },
      $: id => {
        assert.equal(id, 'navigation');
        const links = ['dictionary', 'safety', 'sources'].map(key => makeLink(key, key));
        return {querySelectorAll(selector) {
          assert.equal(selector, 'a[data-view-aliases]');
          return links;
        }};
      },
      view: 'overview', state: {}
    };
    vm.runInNewContext(parse + ';parse();', context);
    assert.equal(context.view, expected, hash + ': hydrated route');
  }
});

test('committed query is restored before and after hydration without erasing a draft', () => {
  const state = exercise('#/search?q=reward%20hacking');
  assert.equal(state.searchField.value, 'reward hacking');
  state.searchField.value = 'draft';
  state.finishLoading();
  const app = read('app.js');
  const start = app.indexOf('function route(){');
  const end = app.indexOf('\nfunction bindControls()', start);
  assert.ok(start >= 0 && end > start, 'locate the actual hydrated router');
  const calls = [];
  const noop = () => {};
  const context = {
    window: {atlasSyncDiscoverSearchQuery(...args) {calls.push(args); state.syncSearch(...args);}},
    view: 'search', state: {q: 'reward hacking'}, routeInitialized: false,
    disposeGames: null, timer: null, clearTimeout: noop,
    page: {contains: () => false}, document: {activeElement: null}, dialog: {open: false},
    renderNav: noop, closeMobileNavigation: noop, bindControls: noop,
    searchPage: () => '', listPage: () => '', renderCollection: noop,
    $: id => {
      if (id === 'discover-mobile-nav') return {open: false};
      if (id === 'main') return {focus: noop, scrollIntoView: noop};
      assert.fail('normal hydration must delegate to the shared helper, not write ' + id);
    },
  };
  vm.createContext(context);
  vm.runInContext(app.slice(start, end), context);
  function hydrate(view, query) {
    context.parse = () => {context.view = view; context.state = {q: query};};
    vm.runInContext('route();', context);
    assert.deepEqual(calls.pop(), [view, query], 'hydrated route delegates the committed query');
    assert.equal(calls.length, 0, 'exactly one shared helper invocation per route');
  }
  hydrate('search', 'reward hacking');
  assert.equal(state.searchField.value, 'draft');
  hydrate('search', 'LoRA & safety');
  assert.equal(state.searchField.value, 'LoRA & safety');
  hydrate('search', '');
  assert.equal(state.searchField.value, '');
  state.searchField.value = 'another draft';
  hydrate('dictionary', '');
  assert.equal(state.searchField.value, 'another draft');
  hydrate('search', '');
  assert.equal(state.searchField.value, '');
  const direct = exercise('#/search?q=first&q=last%20query');
  assert.equal(direct.searchField.value, 'last query');
});

test('slashless legacy hashes have the same rail and search state as hydrated routes', () => {
  const state = exercise('#terms');
  assert.equal(state.title.textContent, 'Concept dictionary');
  assert.equal(state.links.find(link => link.dataset.view === 'dictionary').attrs.get('aria-current'), 'page');
  assert.equal(state.mobile.find(link => link.dataset.view === 'dictionary').attrs.get('aria-current'), 'page');
  state.navigate('#alerts?topic=alignment');
  assert.equal(state.title.textContent, 'Safety observatory');
  assert.equal(state.mainMore.open, true);
  assert.equal(state.mobileMore.open, true);
  state.navigate('#search?q=reward%20hacking');
  assert.equal(state.title.textContent, 'Search AI Updates');
  assert.equal(state.searchField.value, 'reward hacking');
  assert.equal(state.links.filter(link => link.attrs.has('aria-current')).length, 0);
  assert.equal(state.mobile.filter(link => link.attrs.has('aria-current')).length, 0);
  assert.equal(state.mainMore.open, false);
  assert.equal(state.mobileMore.open, false);
  state.navigate('#papers');
  assert.equal(state.title.textContent, 'Research library');
  assert.equal(state.mobile.find(link => link.dataset.view === 'papers').attrs.get('aria-current'), 'page');
  state.navigate('#not-a-workspace');
  assert.equal(state.title.textContent, 'Discover');
  assert.equal(state.links.filter(link => link.attrs.get('aria-current') === 'page').length, 1);
});

test('Escape owns the dismissal of an auto-revealed desktop More across hydration', () => {
  const state = exercise('#/safety');
  const more = state.mainMore;
  assert.equal(more.dataset.atlasAutoOpened, 'true');
  const marker = source.indexOf('/* The native details menu works without scripts;');
  const start = source.indexOf("document.addEventListener('keydown', (event) => {", marker);
  const end = source.indexOf('// A tap or keyboard activation', start);
  assert.ok(marker >= 0 && start > marker && end > start);
  let handler, focused = false, prevented = false;
  more.querySelector = selector => {
    assert.equal(selector, ':scope > summary');
    return {focus() { focused = true; }};
  };
  const document = {
    addEventListener(type, fn) { assert.equal(type, 'keydown'); handler = fn; },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    activeElement: {closest() { return more; }},
  };
  vm.runInNewContext(source.slice(start, end), {document});
  handler({key:'Escape', preventDefault() { prevented = true; }});
  assert.equal(more.open, false);
  assert.equal(focused, true);
  assert.equal(prevented, true);
  state.finishLoading();
  state.syncDisclosure(more, true);
  assert.equal(more.open, false, 'late hydration must respect keyboard dismissal');
  assert.equal(more.dataset.atlasManualTouched, 'true');
  assert.equal(more.dataset.atlasAutoOpened, undefined);
  assert.equal(state.mobileMore.open, true, 'desktop dismissal must not collapse mobile selection');
});


test('browser tab names follow the visible Discover workspace before catalog hydration', () => {
  const state = exercise('#alerts');
  assert.equal(state.document.title, 'Safety observatory · AI Updates');
  state.navigate('#/search?q=agent');
  assert.equal(state.document.title, 'Search AI Updates · AI Updates');
  state.navigate('#/not-a-workspace');
  assert.equal(state.document.title, 'AI Updates — AI research, tools & concepts');
});
