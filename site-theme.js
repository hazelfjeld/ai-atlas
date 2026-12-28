/* Enhance the native dropdown only when scripts can make its drawer modal.
   Without JavaScript, keep the accessible, nonmodal <details> fallback. */
document.documentElement.classList?.add('atlas-enhanced');

// GitHack is a shared origin across unrelated repositories. Discover and the
// standalone Games page already refuse to persist appearance there; the shared
// chrome must follow that same privacy and navigation policy on every page.
const themePersistenceAllowed = !['raw.githack.com', 'rawcdn.githack.com']
  .includes(typeof location === 'undefined' ? '' : location.hostname);

/* Use Discover's saved choice on standalone editorial pages before rendering. */
try {
  const savedTheme = themePersistenceAllowed ? localStorage.getItem('atlas.theme') : null;
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.dataset.theme = savedTheme;
    // CSS keeps native widgets in sync with the shared appearance action.
  }
} catch (_) {
  // Storage may be unavailable; preserve the stylesheet's normal fallback.
}

// Generated term and technology details previously showed only their parent
// section in the shared desktop workspace title, unlike named editorial pages.
// Reuse the existing data-page-label slot; never create a second header, and
// keep the static parent title available without JavaScript.
document.addEventListener('DOMContentLoaded', () => {
  const path = typeof window !== 'undefined' ? (window.location?.pathname || '') : '';
  if (!/(?:^|\/)(?:terms\/MLD-\d+|technology\/TECH-\d+)-[^/]+\.html$/.test(path)) return;
  // Both sibling-chrome technology profiles and nested-chrome concept pages
  // use this one article header, without maintaining two independent paths.
  const bar = document.querySelector('.site-mobile-chrome:not([data-page-label])');
  const title = document.querySelector('main.term-shell h1')?.textContent?.trim();
  if (bar && title && title.length <= 90) {
    bar.dataset.pageLabel = title;
    // The common renderer below supplies the same real heading for all native pages.
  }
});

// The published 1,345 concept pages keep immutable, manifest-verified HTML.
// Their native footer is still inside <main> without JavaScript, where its
// policy/source links remain readable. With JavaScript, move the *existing*
// footer (never clone it) into the same global contentinfo position as
// Discover, technology profiles and editorial pages. This is a bounded shared
// enhancement until the complete concept HTML + manifest can rebuild atomically.
document.addEventListener('DOMContentLoaded', () => {
  if (!/(?:^|\/)terms\/MLD-\d+-[^/]+\.html$/.test(window.location.pathname)) return;
  const main = document.querySelector('body > main.term-shell');
  const footer = main?.querySelector(':scope > footer');
  const nav = document.querySelector('body > nav.site-chrome.term-nav');
  if (!main || !footer || !nav || document.querySelectorAll('footer').length !== 1 ||
      !document.querySelector('a.skip[href="#main"]')) return;
  footer.classList.add('site-chrome__footer');
  main.after(footer);
});

// Reference articles have a real current-page breadcrumb. Their shared rails
// identify a parent workspace, not the article URL. Normalize both together
// after the shared title is established, without changing generated HTML.
function syncReferenceParentSelection(chrome) {
  if (!document.querySelector('main.term-shell .breadcrumb-links > span[aria-current="page"]')) return;
  const desktop = document.querySelectorAll('.site-chrome .site-chrome__links a[aria-current="page"]');
  const mobile = chrome.querySelectorAll('.site-mobile-chrome__menu a[aria-current="page"]');
  if (desktop.length !== 1 || mobile.length !== 1) return;
  const href = desktop[0].getAttribute('href');
  if (!href || mobile[0].getAttribute('href') !== href) return;
  for (const link of [desktop[0], mobile[0]]) link.setAttribute('aria-current', 'location');
}

// Use one DOM-backed workspace title for every native page family, including
// generated concept and technology references. The earlier CSS-only pseudo
// heading was visible but unavailable as text to assistive technology. Keep
// that pseudo heading for the script-free first paint and suppress it using
// the existing :has(> .site-mobile-chrome__title) rule after hydration.
function ensureSharedWorkspaceTitle(chrome, label) {
  if (!chrome || !label || !document.querySelector('.site-chrome')) return;
  if (chrome.querySelector(':scope > .site-mobile-chrome__title')) return;
  const drawer = chrome.querySelector(':scope > details.site-mobile-chrome__nav');
  if (!drawer) return;
  const titleNode = document.createElement('span');
  titleNode.className = 'site-mobile-chrome__title';
  titleNode.textContent = label;
  drawer.insertAdjacentElement('afterend', titleNode);
}

// The main workspace consumes this one-shot intent after catalog hydration.
// Use the same handoff for the slash shortcut and the visible search link.

/* atlas-workspace-collection-context:begin */
// Discover's desktop header already links to the collection's evidence and
// coverage. Reuse that same context slot on native workspaces, obtaining its
// real destination from the existing canonical desktop rail. Do not duplicate
// the link on mobile, and leave the script-free rail/coverage route intact.
function ensureWorkspaceCollectionLink(header, source) {
  if (!header || !source || header.querySelector(':scope > .topbar-status')) return;
  const href = source.getAttribute('href');
  if (!/^(?:\.\.\/)*index\.html#\/sources$/.test(href || '')) return;
  const search = header.querySelector(':scope > .site-mobile-chrome__search');
  if (!search) return;
  const link = document.createElement('a');
  link.className = 'topbar-status';
  link.setAttribute('href', href);
  const dot = document.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  link.append(dot, 'Curated collection');
  search.before(link);
}
document.addEventListener('DOMContentLoaded', () => {
  const coverage = document.querySelector('.site-chrome a[href$="#/sources"]');
  document.querySelectorAll('.site-mobile-chrome').forEach(header => ensureWorkspaceCollectionLink(header, coverage));
});
/* atlas-workspace-collection-context:end */

/* atlas-discover-script-recovery:begin */
// A failed deferred app script is different from slow catalog hydration.
// Capture its resource error before DOMContentLoaded; do not use a timeout.
let discoverAppScriptFailed = false;
document.addEventListener('error', event => {
  const source = event.target;
  if (source?.tagName === 'SCRIPT' && source.getAttribute('src') === 'app.js')
    discoverAppScriptFailed = true;
}, true);

function showDiscoverScriptRecovery() {
  const status = document.getElementById('catalog-loading');
  const form = document.getElementById('global-search');
  if (!status || !form || !discoverAppScriptFailed) return;
  // Keep the real static destination, not an input that cannot return results.
  const browse = document.createElement('a');
  browse.className = 'global-search nojs-catalog-link atlas-script-recovery-link';
  browse.href = 'terms/index.html';
  browse.textContent = 'Browse concepts ↗';
  browse.setAttribute('aria-label', 'Browse concept encyclopedia; interactive search unavailable');
  const hadFocus = form.contains(document.activeElement);
  form.replaceWith(browse);
  if (hadFocus) browse.focus({preventScroll:true});
  status.classList.add('catalog-recovery');
  status.textContent = 'Interactive workspace could not start. Browse the published directories or retry loading. ';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Retry loading';
  retry.addEventListener('click', () => window.location.reload());
  status.append(retry);
  const links = document.createElement('div');
  links.className = 'link-cluster';
  for (const [href, label] of [
    ['terms/index.html', 'Concept encyclopedia'], ['technology/index.html', 'Technology profiles'],
    ['research.html', 'Research library'], ['playbooks.html', 'Playbooks'],
    ['games.html', 'Games'], ['whats-new.html', 'Daily archive']
  ]) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    links.append(link);
  }
  status.append(links);
}
/* atlas-discover-script-recovery:end */

/* atlas-shared-workspace-context:begin */
// Keep the visible workspace identity, header name and menu trigger in step.
// Callers supply their existing nodes: native pages and Discover have different
// title slots, but should never maintain independent naming behavior.
function syncSharedWorkspaceContext(chrome, label, title, mobileToggle) {
  if (!label) return;
  if (title) title.textContent = label;
  if (!chrome) return;
  chrome.dataset.pageLabel = label;
  chrome.setAttribute('aria-label', 'AI Updates mobile header · ' + label);
  if (mobileToggle) mobileToggle.setAttribute('aria-label', 'Toggle navigation · ' + label);
}
if (typeof window !== 'undefined') window.atlasSyncSharedWorkspaceContext = syncSharedWorkspaceContext;
/* atlas-shared-workspace-context:end */

/* atlas-prehydration-section-state:begin */

// A native page may become the canonical destination for an existing hash
// workspace (currently Research), so its mobile href can differ from the
// legacy desktop rail href. Prefer exact hrefs, then the rail's *own* visible
// label; never maintain another page/alias table. This one helper serves both
// prehydration and hydrated navigation and keeps only one mobile item current.
function syncDiscoverMobileSelection(mobileNav, current) {
  if (!mobileNav) return;
  const links = [...mobileNav.querySelectorAll(
    '.site-mobile-chrome__menu a[href]:not(.site-mobile-chrome__brand)')];
  const href = current?.getAttribute('href');
  const label = current?.querySelector('span:not(.nav-count)')?.textContent?.trim();
  // Offline About, demo and encyclopedia links deliberately share bundled
  // workspace hrefs. Disambiguate by the canonical rail label, not DOM order.
  const sameHref = href ? links.filter(link => link.getAttribute('href') === href) : [];
  const selected = (label && sameHref.find(link => link.textContent?.trim() === label)) ||
    (sameHref.length === 1 ? sameHref[0] : null) ||
    (label && links.find(link => link.textContent?.trim() === label)) || sameHref[0];
  links.forEach(link => {
    if (link === selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
if (typeof window !== 'undefined') window.atlasSyncDiscoverMobileSelection = syncDiscoverMobileSelection;

// Restore the committed search query in the shared header, not just the
// results form. A pending catalog hydration must not overwrite a new draft
// the visitor has started typing after the same route was already applied.
let lastDiscoverSearchQuery = null;
function syncDiscoverSearchQuery(view, query) {
  if (view !== 'search') {
    lastDiscoverSearchQuery = null;
    return;
  }
  const field = document.getElementById('global-query');
  if (!field || query === lastDiscoverSearchQuery) return;
  field.value = query;
  lastDiscoverSearchQuery = query;
}
if (typeof window !== 'undefined') window.atlasSyncDiscoverSearchQuery = syncDiscoverSearchQuery;

// One ownership rule for both early and hydrated Discover navigation.
// Only an automatically opened More may be automatically collapsed; an
// explicit user choice survives subsequent renders.
function syncAutomaticDisclosure(disclosure, selected) {
  if (!disclosure) return;
  if (selected && !disclosure.open && disclosure.dataset.atlasManualTouched !== 'true') {
    disclosure.open = true;
    disclosure.dataset.atlasAutoOpened = 'true';
  } else if (!selected && disclosure.dataset.atlasAutoOpened === 'true') {
    disclosure.open = false;
    delete disclosure.dataset.atlasAutoOpened;
  }
}
if (typeof window !== 'undefined') window.atlasSyncAutomaticDisclosure = syncAutomaticDisclosure;

/* The catalog is loaded asynchronously. A visitor can manually close and
   reopen an auto-revealed More disclosure before app.js starts; record that
   choice in the shared parser-loaded chrome so navigation won't undo it. */
document.addEventListener('click', event => {
  const summary = event.target.closest?.(
    '#additional-navigation > summary, #discover-mobile-nav .site-mobile-chrome__more > summary');
  if (summary) {
    // A deliberate close or re-open wins over later asynchronous catalog hydration.
    delete summary.parentElement.dataset.atlasAutoOpened;
    summary.parentElement.dataset.atlasManualTouched = 'true';
  }
});
/* Native pages expose their active rail destination in static HTML. Discover
   must also reflect a direct hash link before its asynchronous catalog loads;
   otherwise Research, dictionary and Games links briefly appear as Discover.
   Derive everything from existing canonical anchors, never another route map. */
document.addEventListener('DOMContentLoaded', () => {
  const rail = document.getElementById('navigation');
  const mobileNav = document.getElementById('discover-mobile-nav');
  if (!rail || !mobileNav) return;
  const originalDiscover = discoverAppScriptFailed ? document.getElementById('page')?.cloneNode(true) : null;
  const syncWhileLoading = () => {
    // A visitor can change hashes before the async catalog binds its own
    // router. Keep both rails and the workspace title correct until hydration.
    if (!document.getElementById('catalog-loading')) return;
    const [routeValue, queryString] = window.location.hash.replace(/^#\/?/, '').split('?');
    const route = routeValue || 'overview';
    const query = Object.fromEntries(new URLSearchParams(queryString || '')).q || '';
    syncDiscoverSearchQuery(route, query);
    const links = [...rail.querySelectorAll('a[data-view]')];
    // The canonical anchors own legacy aliases for both early and hydrated
    // routing. Never maintain a second alias table or fake mobile destination.
    const matched = links.find(link => link.dataset.view === route ||
      (link.dataset.viewAliases || '').split(/\s+/).includes(route));
    // The hydrated router renders unknown hashes as Discover. Follow it here
    // too, including after rapid navigation from a secondary workspace.
    const current = matched || (route === 'search' || route === 'queue' ? null :
      links.find(link => link.dataset.view === 'overview'));
  // Search is an existing functional workspace, but has no primary rail link.
  // Use the real search field's accessible name; never invent a second route list.
  const searchLabel = route === 'search'
    ? (document.getElementById('global-query')?.getAttribute('aria-label')?.trim() || 'Search AI Updates')
    : '';
  // Review queue is also a real workspace without a primary navigation tab.
  // Give it the same early mobile/desktop title and clear the stale Discover
  // selection while catalog hydration is pending, as already done for Search.
  const untabbedLabel = route === 'queue' ? 'Review queue' : searchLabel;
  if (!current && !untabbedLabel) return; // Unknown routes retain the safe fallback.
  for (const link of links) {
    const active = link === current;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  syncDiscoverMobileSelection(mobileNav, current);
  // Make a directly visited secondary workspace discoverable on both rails
  // just as the hydrated app does, without overriding user-opened disclosures.
  const secondary = !!current?.closest('details.nav-more');
  for (const details of [
    document.getElementById('additional-navigation'),
    mobileNav.querySelector('details.site-mobile-chrome__more'),
  ]) {
    syncAutomaticDisclosure(details, secondary);
  }
  const name = current?.querySelector('span:not(.nav-count)')?.textContent?.trim() || untabbedLabel;
  const breadcrumb = document.getElementById('breadcrumb');
  if (name) document.title = current?.dataset.view === 'overview'
    ? 'AI Updates — AI research, tools & concepts' : name + ' · AI Updates';
  const header = document.querySelector('.discover-mobile-chrome');
  syncSharedWorkspaceContext(header, name, breadcrumb, mobileNav.querySelector(':scope > summary'));
  // A direct secondary hash must not show the hard-coded Discover teaser while
  // its requested section is pending. Keep the real loading status visible;
  // only remove the original teaser, never an already-rendered view or error.
  const page = document.getElementById('page');
    if (current?.dataset.view !== 'overview' && page?.querySelector('.discover-heading'))
      page.replaceChildren();
    else if (discoverAppScriptFailed && current?.dataset.view === 'overview' && page && !page.hasChildNodes() && originalDiscover)
      page.replaceChildren(...originalDiscover.cloneNode(true).childNodes);
  };
  syncWhileLoading();
  showDiscoverScriptRecovery();
  window.addEventListener('hashchange', syncWhileLoading);
});
/* atlas-prehydration-section-state:end */

/* atlas-shared-topic-reveal:begin */
// Discover and Research use the same horizontally scrolling topic strip.
// Reveal the selected link after rendering or native hash navigation without
// scrolling the document, moving focus or animating the strip.
function revealSelectedTopic(nav, target = null) {
  const selected = target || nav?.querySelector('a[aria-current="page"]');
  if (!selected || nav.clientWidth === 0 || nav.scrollWidth <= nav.clientWidth) return;
  const bounds = nav.getBoundingClientRect();
  const left = bounds.left + nav.clientLeft;
  const right = left + nav.clientWidth;
  const item = selected.getBoundingClientRect();
  if (item.left < left) nav.scrollLeft += item.left - left;
  else if (item.right > right) nav.scrollLeft += item.right - right;
}
if (typeof window !== 'undefined') {
  window.atlasRevealSelectedTopic = revealSelectedTopic;
  // The selected topic may become clipped when a desktop window is narrowed
  // or a phone rotates. Ignore height-only changes (including mobile browser
  // chrome) and prioritize the keyboard user's focused topic when resizing.
  let topicViewportWidth = window.innerWidth;
  window.addEventListener?.('resize', () => {
    if (window.innerWidth === topicViewportWidth) return;
    topicViewportWidth = window.innerWidth;
    const nav = document.querySelector('.discovery-topics');
    const focused = document.activeElement;
    const focusedTopic = nav?.contains(focused) && focused.matches?.('a[href]') ? focused : null;
    revealSelectedTopic(nav, focusedTopic);
  });
}
/* atlas-shared-topic-reveal:end */

/* atlas-native-research-prehydration:begin */
/* Research has three native hash views, but its shared desktop/mobile rails
   used to announce "Research library" until the catalog finished loading.
   Use the already-rendered local view links as the label source; this makes
   Safety and Publication progress correct on first paint without introducing
   a second route list or affecting script-free navigation. */
function syncResearchNavigation(hashView) {
  const nav = document.querySelector('.research-local-nav');
  const chrome = document.querySelector('.research-mobile-topbar');
  if (!nav || !chrome || !document.querySelector('.site-chrome.research-site-chrome')) return;
  const views = [...nav.querySelectorAll('a[data-nav]')];
  const labelFor = key => views.find(link => link.dataset.nav === key)
    ?.firstChild?.textContent?.trim();
  const researchLabel = labelFor('papers');
  const safetyLabel = labelFor('alerts');
  if (!researchLabel || !safetyLabel) return;

  const selected = views.find(link => link.dataset.nav === hashView) ||
    views.find(link => link.dataset.nav === 'papers');
  if (!selected) return;
  const label = selected.firstChild?.textContent?.trim();
  if (!label) return;
  const parentLabel = selected.dataset.nav === 'alerts' ? safetyLabel : researchLabel;
  // Both rails already contain canonical links generated from site_chrome.py.
  // Change their state, not the routes, order or content of those links.
  document.querySelectorAll(
    '.site-chrome.research-site-chrome .site-chrome__more-links a, ' +
    '.research-mobile-topbar .site-mobile-chrome__more-links a'
  ).forEach(link => {
    const name = link.textContent.trim();
    if (name !== researchLabel && name !== safetyLabel) return;
    if (name === parentLabel) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  views.forEach(link => {
    link.classList.toggle('active', link === selected);
    if (link === selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  revealSelectedTopic(nav);
  document.title = label + ' | AI Updates';
  syncSharedWorkspaceContext(chrome, label, chrome.querySelector('.site-mobile-chrome__title'),
    chrome.querySelector('details.site-mobile-chrome__nav > summary'));
}
if (typeof window !== 'undefined') window.atlasSyncResearchNavigation = syncResearchNavigation;
document.addEventListener('DOMContentLoaded', () => {
  if (!document.querySelector('.research-local-nav')) return;
  const sync = () => syncResearchNavigation(window.location.hash.replace(/^#\/?/, '').split('?')[0]);
  sync();
  window.addEventListener('hashchange', sync);
});
/* atlas-native-research-prehydration:end */

/* atlas-shared-search-submit:begin */
// Keep the submitted native query in its own browser history entry. A
// dynamically created input has no reliable native form restoration on Back.
// Do not use shared-origin storage or modify the URL or unrelated state.
function rememberNativeSearchQuery(query) {
  if (typeof query !== 'string' || query.length > 200) return;
  try {
    const history = window.history;
    const state = history.state;
    if (state !== null && Object.prototype.toString.call(state) !== '[object Object]') return;
    history.replaceState({...state, atlasNativeSearchQuery: query}, '');
  } catch (_) { /* Search still works if history state is unavailable. */ }
}
/* One real submit handler for Discover and native pages. This parser-loaded
   script catches Discover searches before the catalog finishes loading, while
   native forms retain their no-JavaScript navigation-link fallback. */
document.addEventListener('submit', event => {
  const form = event.target;
  if (!form?.matches?.('#global-search, form.site-mobile-chrome__search-form')) return;
  event.preventDefault();
  const query = (form.querySelector('input[type="search"]')?.value || '').trim();
  const route = form.dataset.searchRoute || '#/search';
  const destination = route + (query ? '?q=' + encodeURIComponent(query) : '');
  if (route.startsWith('#/')) {
    if (window.location.hash === destination) window.dispatchEvent(new Event('hashchange'));
    else window.location.hash = destination;
  } else {
    rememberNativeSearchQuery(query);
    rememberSearchFocus();
    window.location.assign(destination);
  }
});
/* atlas-shared-search-submit:end */

/* One field contract for the Discover form and all enhanced native forms.
   Keep the existing native 200-character input limit consistent without
   changing the hash reader, saved links or the script-free browse route. */
function configureSharedSearchField(form, field) {
  form.setAttribute('role', 'search');
  form.setAttribute('aria-label', 'Search AI Updates');
  field.type = 'search';
  field.setAttribute('aria-label', 'Search AI Updates');
  field.placeholder = 'Search';
  field.autocomplete = 'off';
  field.maxLength = 200;
}

/* Normalize the existing search adornments once, regardless of which shell
   provided the form. Keep Discover's actual nodes and native link enhancement;
   neither needs a second form, an independent keyboard hint, or page CSS. */
function configureSharedSearchChrome(form, icon, hint, submit) {
  form.classList.add('atlas-shared-search-form');
  if (icon) {
    icon.classList.add('site-mobile-chrome__search-icon');
    icon.setAttribute('aria-hidden', 'true');
  }
  if (hint) {
    hint.className = 'site-mobile-chrome__search-hint';
    hint.textContent = '/';
    hint.setAttribute('aria-hidden', 'true');
  }
  if (submit) {
    submit.type = 'submit';
    submit.className = 'site-mobile-chrome__search-submit';
    submit.setAttribute('aria-label', 'Submit search');
    submit.textContent = '↵';
  }
}

// Rehydrate only the native entry's last submitted query. No autofocus:
// a Back traversal must not unexpectedly open a phone's keyboard.
function restoreNativeSearchQuery(field) {
  try {
    const query = window.history.state?.atlasNativeSearchQuery;
    if (typeof query === 'string' && query.length <= 200) field.value = query;
  } catch (_) { /* A fresh visit or restricted history retains the empty field. */ }
}

/* Real search everywhere: keep the static link as the no-JavaScript fallback,
   and use its relative route on both root and nested reference pages. */
document.addEventListener('DOMContentLoaded', () => {
  const discoverForm = document.querySelector('#global-search');
  const discoverField = discoverForm?.querySelector('input[type="search"]');
  if (discoverField) configureSharedSearchField(discoverForm, discoverField);
  if (discoverField) configureSharedSearchChrome(discoverForm,
    discoverForm.querySelector(':scope > span'), discoverForm.querySelector(':scope > kbd'),
    discoverForm.querySelector(':scope > button[type="submit"]'));
  document.querySelectorAll('a.site-mobile-chrome__search[href]').forEach(link => {
    const route = link.dataset?.searchRoute || link.getAttribute('href') || '';
    if (!/^(?:\.\.\/)*index\.html#\/search$/.test(route)) return;
    const form = document.createElement('form');
    form.className = link.className + ' site-mobile-chrome__search-form';
    // Retain the original, build-time navigation destination even when this
    // mobile-only form is hidden by the shared desktop breakpoint.
    form.dataset.searchRoute = route;
    const icon = link.querySelector('.site-mobile-chrome__search-icon')?.cloneNode(true);
    if (icon) form.append(icon);
    const field = document.createElement('input');
    field.className = 'site-mobile-chrome__search-input';
    configureSharedSearchField(form, field);
    restoreNativeSearchQuery(field);
    const submit = document.createElement('button');
    const hint = document.createElement('kbd');
    configureSharedSearchChrome(form, icon, hint, submit);
    form.append(field, hint, submit);
    const hadSearchFocus = document.activeElement === link;
    link.replaceWith(form);
    // Hydration must not strand a keyboard user on the document body.
    // Do not steal focus from another control or focus a hidden form.
    if (hadSearchFocus && field.getClientRects().length) field.focus({preventScroll:true});
  });
});

// Move keyboard and visual context to the first newly displayed catalog result.
// Both paginated workspace lists and the native directory use this contract.
function focusNewCollectionResult(container, index = 0) {
  const card = container?.querySelectorAll(':scope > article')[index];
  const target = card?.querySelector('h2 a, h3 a, h2 button, h3 button');
  if (!target) return false;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'center'});
  return true;
}

function rememberSearchFocus() {
  try { sessionStorage.setItem('atlas.searchShortcutPending', '1'); }
  catch (_) { /* The native search link still works without storage. */ }
}


// On a secondary destination, focus the actual active link after a phone-to-
// desktop transition, not its primary parent or the brand. The shared native
// markup already exposes aria-current before JavaScript; do not infer routes.
function focusSharedDesktopRail() {
  // The generated desktop landmark is the same in every family. Keep the
  // workspace-specific CSS and hydration hooks out of keyboard navigation.
  const railSelector = 'nav[aria-label="AI Updates primary navigation"]';
  const destination = document.querySelector(railSelector + ' a[aria-current]');
  // A user may have collapsed More before rotating to mobile. The active link
  // retains aria-current but is not focusable inside a closed <details>.
  // Preserve their disclosure choice; put focus on its visible summary rather
  // than reopening the menu or silently stranding keyboard focus on <body>.
  const collapsedMore = destination?.closest?.(
    'details:not([open])');
  const candidate = collapsedMore?.querySelector(':scope > summary') || destination;
  const brand = document.querySelector(railSelector + ' a[aria-label="AI Updates home"]');
  const firstLink = document.querySelector(railSelector + ' .site-chrome__links a');
  const target = [candidate, brand, firstLink].find(node => node?.getClientRects?.().length);
  if (!target) return;
  target.focus({preventScroll:true});
  // A visible element can still be clipped by a scrolled desktop rail. Reveal
  // it in that rail only; never scroll the reading workspace on drawer handoff.
  const rail = target.closest?.(railSelector);
  if (!rail?.getBoundingClientRect || !target.getBoundingClientRect) return;
  const frame = rail.getBoundingClientRect();
  const bounds = target.getBoundingClientRect();
  const top = frame.top + rail.clientTop + 4;
  const bottom = frame.top + rail.clientTop + rail.clientHeight - 4;
  if (bounds.top < top) rail.scrollTop += bounds.top - top;
  else if (bounds.bottom > bottom) rail.scrollTop += bounds.bottom - bottom;
}

// Close a native shared drawer and release its background immediately, rather
// than leaving an invisible focused link or an inert workspace until the
// asynchronous <details> toggle event runs. Used on outside dismissal and
// BFCache restoration across editorial, reference and Discover routes.
function closeSharedDrawers({restoreFocus = false, desktopFocus = false} = {}) {
  const menus = document.querySelectorAll('details.site-mobile-chrome__nav[open]');
  // Browsers can blur links as soon as the mobile drawer becomes display:none.
  // Track the open drawer itself, not only a focus state already lost to reflow.
  const moveFocusToDesktop = desktopFocus && menus.length > 0;
  menus.forEach(menu => {
    const hadFocus = menu.contains(document.activeElement);
    menu.open = false;
    if (!desktopFocus && (restoreFocus || hadFocus))
      menu.querySelector('summary')?.focus({preventScroll:true});
  });
  syncSharedDrawerIsolation();
  if (desktopFocus && moveFocusToDesktop) focusSharedDesktopRail();
}

/* The native details menu works without scripts; enhance it to match the
   Discover drawer's Escape and outside-click behavior when JS is available. */
document.addEventListener('keydown', (event) => {
  // Match Discover's mobile drawer: Tab must not escape behind an open rail.
  // This is progressive enhancement; native <details> links work without JS.
  if (event.key === 'Tab' && !event.defaultPrevented && window.innerWidth <= 650) {
    const menu = document.querySelector('details.site-mobile-chrome__nav[open]');
    if (menu) {
      // Closed native details can still report client rectangles in Chromium.
      // Exclude their hidden descendants, but keep their own summary reachable.
      // This also avoids counting the outer summary twice before hydration.
      const stops = [...menu.querySelectorAll('a[href],button:not([disabled]),summary')]
        .filter(el => {
          if (!el.getClientRects().length) return false;
          for (let ancestor = el.parentElement; ancestor && ancestor !== menu; ancestor = ancestor.parentElement) {
            if (ancestor.matches('details:not([open])') && el !== ancestor.querySelector(':scope > summary')) return false;
          }
          return true;
        });
      if (stops.length) {
        const first = stops[0], last = stops[stops.length - 1];
        const current = document.activeElement;
        if (event.shiftKey && (current === first || !menu.contains(current))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (current === last || !menu.contains(current))) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    return;
  }
  if (event.key === 'Escape') {
    if (event.defaultPrevented) return;
    // Escape has the same deliberate disclosure ownership on both rails.
    const dismissMore = more => {
      if (more.dataset?.atlasAutoOpened === 'true') {
        delete more.dataset.atlasAutoOpened;
        more.dataset.atlasManualTouched = 'true';
      }
      more.open = false;
      more.querySelector(':scope > summary')?.focus({preventScroll:true});
    };
    if (document.querySelectorAll('details.site-mobile-chrome__nav[open]').length) {
      // Dismiss the focused secondary disclosure first, just as on desktop.
      // Keep the enclosing mobile drawer modal until its own Escape.
      const nestedMore = document.activeElement?.closest?.(
        'details.site-mobile-chrome__nav[open] details.site-mobile-chrome__more[open]');
      if (nestedMore) {
        dismissMore(nestedMore);
        event.preventDefault();
        return;
      }
      closeSharedDrawers({restoreFocus:true});
      event.preventDefault();
      return;
    }
    // Discover and standalone rails share a native desktop More disclosure.
    // Close only the one holding keyboard focus; leave dialogs and other
    // page-level Escape actions alone. Native links still work without JS.
    if (document.querySelector('dialog[open],[role="dialog"][aria-modal="true"]')) return;
    const more = document.activeElement?.closest?.('details.site-chrome__more[open], details#additional-navigation[open]');
    if (more) {
      dismissMore(more);
      event.preventDefault();
    }
    return;
  }
  // Discover's / keyboard search should work on every standalone page too.
  if (event.key !== '/' || event.defaultPrevented || event.repeat || event.isComposing ||
      event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target;
  if (target?.closest?.('input,textarea,select,[contenteditable],[role="textbox"]')) return;
  // An open native or ARIA-modal record belongs to its own keyboard scope.
  // Do not leave Research detail dialogs for the site-wide search route.
  if (document.querySelector('dialog[open],[role="dialog"][aria-modal="true"]')) return;
  if (document.querySelector('details.site-mobile-chrome__nav[open]')) return;
  const inline = document.querySelector('#global-query') ||
    document.querySelector('.site-mobile-chrome__search-input');
  if (inline && inline.getClientRects().length) {
    event.preventDefault();
    inline.focus({preventScroll:true});
    return;
  }
  // Desktop native workspaces hide their mobile search form; the old
  // link has already been enhanced into that form. Preserve Discover's
  // '/' shortcut by following that same real search destination instead
  // of silently doing nothing on Research, News, Games and directories.
  const recoveryLink = document.querySelector('a.atlas-script-recovery-link');
  if (recoveryLink?.getClientRects().length) {
    event.preventDefault();
    recoveryLink.focus({preventScroll:true});
    return;
  }
  const hiddenSearchRoute = document.querySelector('form.site-mobile-chrome__search-form')?.dataset.searchRoute;
  if (hiddenSearchRoute) {
    event.preventDefault();
    rememberSearchFocus();
    window.location.assign(hiddenSearchRoute);
    return;
  }
  const search = document.querySelector('a.site-mobile-chrome__search[href]');
  if (!search) return;
  event.preventDefault();
  // After a cross-page / shortcut, make the real Discover search input ready
  // for typing, rather than requiring a second tap. No-JS links still work.
  rememberSearchFocus();
  search.click();
});
// A tap or keyboard activation of the existing search link must have the same
// one-step focus behavior as /. Do not affect modified/new-tab navigation.
document.addEventListener('click', event => {
  normalizeResearchEarlyLink(event);
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
      event.metaKey || event.altKey || event.shiftKey) return;
  dismissSharedHashDrawer(event);
  const link = event.target?.closest?.('a.site-mobile-chrome__search[href]');
  if (!link) return;
  const route = link.dataset?.searchRoute;
  // The native href remains a truthful browse link until hydration. An
  // ordinary enhanced activation still opens actual search immediately.
  if (route && /^(?:\.\.\/)*index\.html#\/search$/.test(route)) {
    if (link.target && link.target !== '_self') return;
    event.preventDefault();
    rememberSearchFocus();
    window.location.assign(route);
  } else if (!route) {
    rememberSearchFocus();
  }
});

// The shared drawer owns deliberate local hash navigation before and after
// hydration, including resetting filters within the same workspace. Leave
// cross-document links, downloads and modified activations to the browser.
function dismissSharedHashDrawer(event) {
  const link = event.target?.closest?.('details.site-mobile-chrome__nav[open] a[href^="#/"]');
  if (!link) {
    // Native pages use ordinary relative links. Selecting the exact current
    // document should dismiss the drawer like Discover, not reload the page
    // and discard a draft, scroll position or in-progress game. Compare the
    // full resolved URL so a different query or fragment still navigates.
    const current = typeof window !== 'undefined' ? window.location.href : '';
    if (!current) return;
    const native = event.target?.closest?.('details.site-mobile-chrome__nav[open] a[href]');
    if (!native || native.href !== current || native.hasAttribute('download') ||
        (native.target && native.target !== '_self')) return;
    event.preventDefault();
    closeSharedDrawers({restoreFocus:true});
    return;
  }
  if (link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  const sameRoute = link.getAttribute('href') === window.location.hash;
  closeSharedDrawers({restoreFocus:true});
  if (!sameRoute) document.getElementById('main')?.focus({preventScroll:true});
}

// A newly rendered record or comparison starts at its first evidence and
// first column, without changing the native dialog's chosen focus target.
function resetSharedDialogReadingPosition(dialog, region) {
  dialog.scrollTop = 0;
  if (region) region.scrollLeft = 0;
}

// A genuine backdrop tap dismisses a record, but a gesture starting inside
// the reading panel must not discard it when the pointer leaves its edge.
function bindSharedDialogBackdrop(dialog, close) {
  let startedOutside = false;
  const outside = event => {
    if (event.target !== dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom;
  };
  dialog.addEventListener('pointerdown', event => {
    startedOutside = event.isPrimary && event.button === 0 && outside(event);
  });
  dialog.addEventListener('pointercancel', () => { startedOutside = false; });
  dialog.addEventListener('close', () => { startedOutside = false; });
  dialog.addEventListener('click', event => {
    const dismiss = startedOutside && event.detail > 0 && outside(event);
    startedOutside = false;
    if (dialog.open && dismiss) close();
  });
}

// The same desktop More dismissal policy applies to pointer and keyboard
// navigation across Discover and every native page. Preserve an active
// secondary destination so its section indication remains visible.
function dismissInactiveDesktopMore(target, restoreFocusedSummary = false) {
  if (typeof window === 'undefined' || window.innerWidth <= 650) return;
  document.querySelectorAll(
    'details.site-chrome__more[open], details#additional-navigation[open]'
  ).forEach(menu => {
    if (menu.contains(target)) return;
    if (menu.querySelector('.site-chrome__more-links a[aria-current], .nav-more-links a[aria-current]')) return;
    const hadFocus = restoreFocusedSummary && menu.contains(document.activeElement);
    menu.open = false;
    if (hadFocus) menu.querySelector(':scope > summary')?.focus({preventScroll:true});
  });
}
document.addEventListener('pointerdown', (event) => {
  normalizeResearchEarlyLink(event);
  // A modal drawer deliberately makes the background inert. An outside tap
  // dismisses it first; return keyboard/AT focus to the still-visible toggle.
  if ([...document.querySelectorAll('details.site-mobile-chrome__nav[open]')]
      .some(menu => !menu.contains(event.target))) {
    closeSharedDrawers({restoreFocus:true});
  }
  /* atlas-shared-desktop-more-dismiss:begin */
  dismissInactiveDesktopMore(event.target, true);
  /* atlas-shared-desktop-more-dismiss:end */
});
// When keyboard focus leaves an inactive More disclosure, use the same shared
// dismissal behavior as an outside pointer. This prevents the expanded rail
// from persisting while tabbing through the page; script-free <details> and
// the selected secondary destination keep their existing behavior.
document.addEventListener('focusin', event => {
  dismissInactiveDesktopMore(event.target);
});

/* Discover makes its open drawer modal to assistive technology. The native
   shared drawer already traps Tab and scroll; isolate its background as well.
   Preserve any pre-existing inert state when the drawer closes or a device
   rotates into desktop mode. No-JS native <details> remains usable. */
const isolatedDrawerSiblings = new Map();
function syncSharedDrawerIsolation() {
  for (const [element, wasInert] of isolatedDrawerSiblings) element.inert = wasInert;
  isolatedDrawerSiblings.clear();
  const drawer = typeof window !== 'undefined' && window.innerWidth <= 650 &&
    typeof document.querySelector === 'function'
    ? document.querySelector('details.site-mobile-chrome__nav[open]') : null;
  if (!drawer) return;
  for (let node = drawer; node && node !== document.body; node = node.parentElement) {
    if (!node.parentElement) break;
    for (const sibling of node.parentElement.children) {
      if (sibling === node || /^(SCRIPT|STYLE|LINK)$/.test(sibling.tagName)) continue;
      isolatedDrawerSiblings.set(sibling, sibling.inert);
      sibling.inert = true;
    }
  }
}
// "toggle" is not reliably bubbling on <details>; capture it at the document.
// A long drawer must start at its shared brand/primary destinations when
// reopened, rather than retaining a previous visit's scrolled-down position.
// Do not move the scroll position when focus is already inside the menu.
function resetSharedDrawerScroll(drawer) {
  const menu = drawer?.querySelector?.(':scope > .site-mobile-chrome__menu');
  if (drawer?.open && menu && !menu.contains(document.activeElement)) menu.scrollTop = 0;
}
document.addEventListener('toggle', event => {
  if (event.target?.matches?.('details.site-mobile-chrome__nav')) {
    syncSharedDrawerIsolation();
    resetSharedDrawerScroll(event.target);
  }
}, true);
// A desktop rail link can lose DOM focus when CSS hides the rail during a
// desktop-to-mobile resize. Remember actual keyboard focus before the browser
// blurs it, so it never gets stranded on <body> behind the mobile header.
// Discover's brand, appearance action and coverage link sit outside #navigation.
// Track the whole desktop rail, just as on every native page.
let lastDesktopRailFocus = null;
let lastMobileToggleFocus = null;
let lastSharedSearchFocus = null;
document.addEventListener('focusin', event => {
  normalizeResearchEarlyLink(event);
  lastDesktopRailFocus = event.target?.closest?.('nav[aria-label="AI Updates primary navigation"]') ? event.target : null;
  lastMobileToggleFocus = event.target?.matches?.('details.site-mobile-chrome__nav summary')
    ? event.target : null;
  // Keyboard wrap to the fixed outer toggle also restores the top of the rail.
  if (event.target?.matches?.('details.site-mobile-chrome__nav > summary'))
    resetSharedDrawerScroll(event.target.parentElement);
  lastSharedSearchFocus = event.target?.matches?.(
    '#global-query, .site-mobile-chrome__search-input, .site-mobile-chrome__search-submit'
  ) ? event.target : null;
});
let lastViewportWasDesktop = typeof window !== 'undefined' && window.innerWidth > 650;
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', () => {
    const desktopNow = window.innerWidth > 650;
    // Close a native menu before it becomes hidden by desktop CSS.
    if (desktopNow) {
      // A closed mobile drawer's focused toggle also becomes hidden on resize.
      // An open drawer is handled by closeSharedDrawers; avoid double focus.
      const restoreClosedToggle = !lastViewportWasDesktop && lastMobileToggleFocus &&
        !lastMobileToggleFocus.getClientRects().length &&
        [document.body, document.documentElement, lastMobileToggleFocus].includes(document.activeElement);
      const drawerWasOpen = !!document.querySelector('details.site-mobile-chrome__nav[open]');
      closeSharedDrawers({desktopFocus:true});
      if (restoreClosedToggle && !drawerWasOpen) focusSharedDesktopRail();
      // Discover hides its mobile submit button on desktop; some generated
      // references hide the whole search form. Keep keyboard context without
      // submitting a draft or navigating away during a viewport change.
      if (!lastViewportWasDesktop && !drawerWasOpen && lastSharedSearchFocus &&
          !lastSharedSearchFocus.getClientRects().length &&
          [document.body, document.documentElement, lastSharedSearchFocus].includes(document.activeElement)) {
        const input = lastSharedSearchFocus.closest('form')?.querySelector('input[type="search"]');
        if (input?.getClientRects().length) input.focus({preventScroll:true});
        else focusSharedDesktopRail();
      }
    } else {
      syncSharedDrawerIsolation();
      // Only restore focus if a previously focused rail item just became
      // hidden, and no other visible control has taken focus in the meantime.
      if (lastViewportWasDesktop && lastDesktopRailFocus &&
          !lastDesktopRailFocus.getClientRects().length &&
          [document.body, document.documentElement, lastDesktopRailFocus].includes(document.activeElement)) {
        document.querySelector('details.site-mobile-chrome__nav summary')?.focus({preventScroll:true});
      }
    }
    lastViewportWasDesktop = desktopNow;
  });
}

// Restore a saved appearance changed on another page when this one comes back
// from BFCache. Reuse the same generated theme buttons and accessibility state;
// do not override an unsaved choice or blocked storage.
// Discover's sidebar action and Games' existing header action must expose
// the same pressed state as the native theme actions on standalone pages.
// Keep their existing accessible names and click handlers intact.
/* Discover and native rails share the same sidebar-bottom structure and CSS.
   Retain script-free native navigation when JS is disabled. */
function buildSharedRailBottom(rail) {
  if (!rail || typeof rail.querySelector !== 'function') return null;
  const previous = rail.querySelector('.sidebar-bottom');
  if (previous) return previous;
  const home = rail.querySelector('.site-chrome__brand')?.getAttribute('href') || '';
  const suffix = 'index.html#/overview';
  if (!home.endsWith(suffix)) return null;
  const prefix = home.slice(0, -suffix.length);
  const bottom = document.createElement('div');
  bottom.className = 'sidebar-bottom site-chrome__bottom';
  const snapshot = document.createElement('div');
  snapshot.className = 'snapshot';
  const dot = document.createElement('i');
  dot.setAttribute('aria-hidden', 'true');
  const description = document.createElement('span');
  description.append('Research snapshot');
  const date = document.createElement('small');
  date.textContent = 'November 1, 2026';
  description.append(date);
  snapshot.append(dot, description);
  const motto = document.createElement('p');
  motto.append('Sources, not speculation.', document.createElement('br'), 'Tradeoffs, not rankings.');
  const coverage = document.createElement('a');
  coverage.href = prefix + 'index.html#/sources';
  coverage.textContent = 'Coverage & collection status ↗';
  const actions = document.createElement('div');
  actions.className = 'sidebar-actions';
  const sourced = document.createElement('span');
  sourced.textContent = 'Curated & sourced';
  actions.append(sourced);
  bottom.append(snapshot, motto, coverage, actions);
  rail.append(bottom);
  return bottom;
}
function syncSharedThemeAction(button, theme) {
  button.setAttribute('aria-pressed', String(theme === 'dark'));
  button.textContent = '◐  ' + (theme === 'dark' ? 'Dark' : 'Light') + ' theme';
}

function syncPrimaryThemeButton(theme) {
  const button = document.getElementById?.('theme-toggle');
  if (!button) return;
  // Discover and Games reuse their existing control; normalize its name to
  // the shared toggle contract when a saved theme changes in another tab or
  // the page returns from BFCache. aria-pressed reports the actual theme.
  button.setAttribute('aria-label', 'Toggle color theme');
  button.setAttribute('aria-pressed', String(theme === 'dark'));
}
function syncSharedThemeControls(theme) {
  syncPrimaryThemeButton(theme);
  document.querySelectorAll('.site-chrome__theme-toggle').forEach(button => {
    syncSharedThemeAction(button, theme);
  });
}
function syncSharedStoredTheme(theme) {
  if (theme !== 'dark' && theme !== 'light') return;
  document.documentElement.dataset.theme = theme;
  syncSharedThemeControls(theme);
}
function effectiveSharedTheme() {
  return document.documentElement.dataset.theme ||
    (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
// CSS already follows the operating system when no explicit theme is chosen.
// Keep the shared desktop rail and mobile drawer controls in step without
// persisting an OS change as a user selection (including the offline demo).
if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const syncSystemTheme = () => {
    if (!document.documentElement.dataset.theme) syncSharedThemeControls(effectiveSharedTheme());
  };
  if (systemTheme.addEventListener) systemTheme.addEventListener('change', syncSystemTheme);
  else if (systemTheme.addListener) systemTheme.addListener(syncSystemTheme);
}
function toggleSharedTheme() {
  const chosen = effectiveSharedTheme() === 'dark' ? 'light' : 'dark';
  syncSharedStoredTheme(chosen);
  if (themePersistenceAllowed) {
    try { localStorage.setItem('atlas.theme', chosen); }
    catch (_) { /* Theme still changes when persistence is unavailable. */ }
  }
}
// The existing Discover and standalone Games buttons are shell UI. Bind both
// before catalog hydration, then move the Games button into the shared rail.
function bindSharedPrimaryAppearance() {
  const button = document.querySelector('#sidebar #theme-toggle') ||
    document.querySelector('.games-header__inner > #theme-toggle');
  if (!button) return null;
  button.addEventListener('click', toggleSharedTheme);
  syncPrimaryThemeButton(effectiveSharedTheme());
  return button;
}
function restoreSharedThemeAfterHistory() {
  if (!themePersistenceAllowed) return;
  let savedTheme;
  try { savedTheme = localStorage.getItem('atlas.theme'); }
  catch (_) { return; }
  syncSharedStoredTheme(savedTheme);
}
// The same saved appearance must stay consistent across already-open Atlas
// workspaces too. Storage notifications fire in other tabs, not the source tab.
// Ignore unrelated/invalid values and preserve script-free rendering.
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('storage', (event) => {
    if (themePersistenceAllowed && event.key === 'atlas.theme') syncSharedStoredTheme(event.newValue);
  });
}

// Back/Forward can change a native hash view without restoring a document.
// Close the shared drawer on a workspace transition, not an in-place filter
// change: nested More disclosure choices and keyboard focus must survive those.
function dismissSharedDrawerOnHashChange(event) {
  if (!event.oldURL || !event.newURL || event.oldURL === event.newURL ||
      !document.querySelector('details.site-mobile-chrome__nav[open]')) return;
  const section = url => (url.split('#')[1] || '').replace(/^\/?/, '').split('?')[0];
  if (section(event.oldURL) === section(event.newURL)) return;
  closeSharedDrawers({restoreFocus:true});
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('hashchange', dismissSharedDrawerOnHashChange);
}

// Restoring a page from the back/forward cache must not resurrect a modal
// drawer with stale inert siblings or hidden keyboard focus.
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      // Browsers may blur a focused menu link before restoring a cached page.
      // Return focus to the visible toggle before hiding the restored drawer.
      const desktopNow = window.innerWidth > 650;
      closeSharedDrawers(desktopNow ? {desktopFocus:true} : {restoreFocus:true});
      restoreSharedThemeAfterHistory();
    }
  });
}

/* Use the existing canonical selected link as the standalone workspace
   breadcrumb, matching Discover without introducing duplicate navigation. */
// One accessible count contract for the SPA's real badge and the native
// rail's CSS badge. Keep the destination name separate from changing totals.
function syncSharedRailCount(link, count, label, badge = null, unit = 'catalog records') {
  const formatted = Number(count).toLocaleString('en-US');
  if (badge) {
    badge.textContent = formatted;
    badge.setAttribute('aria-hidden', 'true');
  } else {
    link.setAttribute('data-atlas-catalog-count', formatted);
  }
  link.setAttribute('aria-label', label);
  link.setAttribute('aria-description', formatted + ' ' + unit);
}

// Catalog totals come from the same validated rows as Discover's first-paint
// rail. Native pages use them without fetching a manifest or changing labels.
function syncSharedNativeCatalogCounts(primary) {
  if (!primary || typeof primary.querySelectorAll !== 'function') return;
  /* atlas-native-catalog-counts:begin */
  const counts = {"index.html#/dictionary":1435,"index.html#/technologies":312,"index.html#/safety":10,"index.html#/papers":30,"research.html":30};
  /* atlas-native-catalog-counts:end */
  for (const link of primary.querySelectorAll('a[href]')) {
    const route = link.getAttribute('href').replace(/^\.\.\//, '');
    if (!Object.hasOwn(counts, route)) continue;
    syncSharedRailCount(link, counts[route], link.textContent.trim());
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Discover has no native .site-mobile-chrome element. Normalize its
  // script-free navigation before the early return, then again for generated
  // native menus that are appended during this same hydration callback.
  syncCanonicalResearchEntry();
  bindSharedPrimaryAppearance();
  const chrome = document.querySelector('.site-mobile-chrome');
  if (!chrome) return;
  const active = document.querySelector('.site-chrome__links a[aria-current]');
  const heading = document.querySelector('main h1');
  // A selected primary section is not the identity of an editorial subpage.
  // Respect the server-rendered page label on first paint and after hydration.
  const label = chrome.dataset.pageLabel || active?.textContent?.trim() || heading?.textContent?.trim() || document.title.split('·')[0].trim();
  const mobileToggle = chrome.querySelector(':scope > details.site-mobile-chrome__nav > summary');
  syncSharedWorkspaceContext(chrome, label, null, mobileToggle);
  ensureSharedWorkspaceTitle(chrome, label);
  syncReferenceParentSelection(chrome);
  // Reuse the canonical desktop brand in the native mobile drawer. Never
  // maintain a second logo template; no-JS <details> navigation still works.
  const menu = chrome.querySelector('.site-mobile-chrome__menu');
  const desktopBrand = document.querySelector('.site-chrome__brand');
  if (menu && desktopBrand && !menu.querySelector('.site-mobile-chrome__brand')) {
    const mobileBrand = desktopBrand.cloneNode(true);
    mobileBrand.className = 'site-mobile-chrome__brand';
    menu.prepend(mobileBrand);
  }

  // Match Discover's existing "More sections" rail on every native page.
  // This is one progressive desktop enhancement; the original seven primary
  // links, mobile drawer and script-free navigation remain unchanged.
  const desktopRail = document.querySelector('.site-chrome');
  const desktopPrimary = desktopRail?.querySelector?.('.site-chrome__links');
  syncSharedNativeCatalogCounts(desktopPrimary);
  if (desktopPrimary && !desktopRail.querySelector('.site-chrome__more')) {
    // The brand is the canonical relative-root link for both root and nested
    // concept/technology routes. Never guess the deployment's base pathname.
    const homeLink = desktopRail.querySelector('.site-chrome__brand')?.getAttribute('href') || '';
    if (homeLink.endsWith('index.html#/overview')) {
      const prefix = homeLink.slice(0, -'index.html#/overview'.length);
      /* atlas-secondary-data:begin */
      const sharedSecondarySections = [
        ["index.html#/safety", "Safety observatory"],
        ["index.html#/papers", "Research library"],
        ["index.html#/compare", "Compare tools"],
        ["index.html#/saved", "Your notebook"],
        ["index.html#/sources", "Sources & coverage"],
        ["demo.html", "Guided professor demo"],
        ["terms/index.html", "Concept encyclopedia"],
        ["downloads/Atlas_Demo_Offline.html", "Offline demo download ↓"],
      ];
      /* atlas-secondary-data:end */
      const more = document.createElement('details');
      more.className = 'site-chrome__more';
      const trigger = document.createElement('summary');
      trigger.textContent = 'More sections';
      more.append(trigger);
      const links = document.createElement('div');
      links.className = 'site-chrome__more-links';
      sharedSecondarySections.forEach(([route, label]) => {
        const a = document.createElement('a');
        a.href = prefix + route;
        a.textContent = label;
        if (route === 'downloads/Atlas_Demo_Offline.html') a.download = '';
        links.append(a);
      });
      more.append(links);
      desktopPrimary.insertAdjacentElement('afterend', more);
    }
  }

  syncSharedNativeCatalogCounts(desktopRail?.querySelector?.('.site-chrome__more-links'));

  // The desktop rail already owns the eight secondary destinations.
  // Expose those same working routes in every mobile drawer without maintaining
  // a second list or altering the seven script-free primary links.
  if (menu && !menu.querySelector('.site-mobile-chrome__more')) {
    const sourceLinks = document.querySelector(
      '#additional-navigation .nav-more-links, .site-chrome__more-links');
    if (sourceLinks) {
      const more = document.createElement('details');
      more.className = 'site-mobile-chrome__more';
      const summary = document.createElement('summary');
      summary.textContent = 'More sections';
      const links = document.createElement('div');
      links.className = 'site-mobile-chrome__more-links';
      sourceLinks.querySelectorAll('a[href]').forEach(source => {
        const link = document.createElement('a');
        link.setAttribute('href', source.getAttribute('href'));
        link.textContent = (source.querySelector('span:not(.nav-count)')?.textContent ||
          source.textContent).trim();
        if (source.hasAttribute('download'))
          link.setAttribute('download', source.getAttribute('download') || '');
        links.append(link);
      });
      if (links.children.length === 8) {
        more.append(summary, links);
        menu.append(more);
      }
    }
  }

  // All page families use the shared appearance action in their native drawer.
  // Discover retains its original desktop sidebar button; Games retains its
  // desktop header action, but uses this same control inside the mobile drawer.
  // Native links and no-JavaScript navigation remain untouched.
  if (typeof document.createElement === 'function' && menu) {
    const rail = document.querySelector('.site-chrome');
    const existing = document.getElementById?.('theme-toggle');
    const railBottom = buildSharedRailBottom(rail);
    const desktopAction = railBottom?.querySelector('.sidebar-actions');
    // Games already owns a working theme button, but formerly floated it over
    // the desktop search bar. Reparent that SAME control into Discover's
    // canonical rail action slot after the shared click handler is registered.
    // A stable ID, existing listeners and the mobile drawer action survive.
    // CSS hides its old header position on first paint to prevent a jump.
    if (existing && desktopAction &&
        document.querySelector('.games-header__inner > #theme-toggle') === existing) {
      desktopAction.prepend(existing);
      existing.classList.add('site-chrome__theme-toggle--rail');
    }
    const containers = rail && !existing && desktopAction ? [desktopAction, menu] :
      existing ? [menu] : [];
    if (containers.length && !menu.querySelector('.site-chrome__theme-toggle')) {
      const controls = [];
      const syncThemeButtons = () => {
        const theme = effectiveSharedTheme();
        syncPrimaryThemeButton(theme);
        controls.forEach(button => {
          syncSharedThemeAction(button, theme);
        });
      };
      for (const container of containers) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'site-chrome__theme-toggle' +
          (container === desktopAction ? ' site-chrome__theme-toggle--rail icon-button' : '');
        button.setAttribute('aria-label', 'Toggle color theme');
        button.addEventListener('click', toggleSharedTheme);
        if (container === desktopAction) container.prepend(button);
        else {
          // Keep the appearance action in the same place on every mobile
          // workspace, even when its selected secondary section expands More.
          // Insert in DOM order so keyboard navigation matches the visual rail.
          const more = menu.querySelector('.site-mobile-chrome__more');
          if (more) more.before(button);
          else container.append(button);
        }
        controls.push(button);
      }
      syncThemeButtons();
    }
  }  syncCanonicalResearchEntry();
});

/* atlas-early-research-activation:begin */
// Reuse the already registered shared click, pointerdown and focus handlers;
// additional global listeners would compete with the existing drawer/focus
// behavior. Canonicalize Research just before early link activation while
// preserving script-free and offline routes and every other destination.
function normalizeResearchEarlyLink(event) {
  const link = event.target?.closest?.('a[href]');
  if (!link || !isSharedNavigationLink(link)) return;
  const label = link.querySelector('span:not(.nav-count)')?.textContent?.trim() ||
    link.textContent?.trim();
  if (label === 'Research library') syncCanonicalResearchEntry();
}
/* atlas-early-research-activation:end */

/* atlas-canonical-research-entry:begin */
// Preserve legacy hash links for script-free and offline users, but use the
// existing native Research workspace on live pages after shared chrome builds.
// Desktop and mobile landmarks are generated by the same navigation renderer.
// Resolve their links by the common contract, not Discover/native wrapper classes.
function isSharedNavigationLink(link) {
  return !!link.closest('nav[aria-label="AI Updates primary navigation"], nav[aria-label="AI Updates sections"]');
}
function syncCanonicalResearchEntry() {
  if (typeof window === 'undefined' || window.ATLAS_OFFLINE) return;
  const home = document.querySelector('nav[aria-label="AI Updates primary navigation"] a[aria-label="AI Updates home"]')?.getAttribute('href') || '';
  const suffix = 'index.html#/overview';
  const prefix = home === '#/overview' ? '' : home.endsWith(suffix) ? home.slice(0, -suffix.length) : null;
  if (prefix === null || typeof document.querySelectorAll !== 'function') return;
  const oldLinks = new Set([prefix + 'index.html#/papers']);
  if (!prefix) oldLinks.add('#/papers');
  document.querySelectorAll('a[href]').forEach(link => {
    if (!oldLinks.has(link.getAttribute('href'))) return;
    const label = link.querySelector('span:not(.nav-count)')?.textContent?.trim() ||
      link.textContent?.trim();
    const sharedNav = label === 'Research library' && isSharedNavigationLink(link);
    const discoveryCta = link.matches('.reading-link a.btn') &&
      link.textContent?.includes('Open the library');
    if (sharedNav || discoveryCta) link.setAttribute('href', prefix + 'research.html');
  });
}
/* atlas-canonical-research-entry:end */

/* Reuse the Discover empty-result structure on the native collections.
   Reset uses the real existing control, preserving filters, URL and focus. */
function sharedCollectionEmpty(message, resetId) {
  const panel = document.createElement('div');
  panel.className = 'empty collection-empty';
  const heading = document.createElement('h3');
  heading.textContent = 'No matches in this collection.';
  const description = document.createElement('p');
  description.textContent = message;
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'btn';
  reset.textContent = 'Clear filters';
  reset.addEventListener('click', () => {
    const control = document.getElementById(resetId);
    if (!control || control.disabled) return;
    control.focus();
    control.click();
  });
  panel.append(heading, description, reset);
  return panel;
}
