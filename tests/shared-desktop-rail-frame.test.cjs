'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

test('Discover and native families share a desktop rail layout source of truth', () => {
  const css = read('site-chrome.css');
  const frame = css.split('/* atlas-unified-desktop-rail-frame:begin */')[1]
    ?.split('/* atlas-unified-desktop-rail-frame:end */')[0];
  assert.ok(frame, 'shared layout contract exists');
  assert.match(frame, /@media \(min-width:651px\)/);
  assert.match(frame, /--atlas-desktop-rail-width:242px/);
  assert.match(frame, /--atlas-desktop-rail-width:215px/);
  assert.match(frame, /max-width:1200px/);
  assert.match(frame, /\.app-shell\{grid-template-columns:var\(--atlas-desktop-rail-width\)/);
  assert.match(frame, /:is\(\.app-shell > \.sidebar, \.site-chrome\)\{[^}]*width:var\(--atlas-desktop-rail-width\)!important[^}]*padding:var\(--atlas-desktop-rail-top\)/s);
  assert.match(frame, /body:has\(\.site-chrome\)\{padding-left:var\(--atlas-desktop-rail-width\)\}/);
  assert.doesNotMatch(frame, /\.app-shell > \.sidebar\s*\{/, 'no independently maintained Discover outer rail width or padding');
  assert.match(frame, /\.site-mobile-chrome\{left:var\(--atlas-desktop-rail-width\)\}/);
  assert.match(frame, /\.site-chrome \.site-chrome__links a\{[^}]*padding:11px 12px!important/s);
  assert.match(frame, /\.site-chrome \.site-chrome__name\{font-size:25px\}/);
  assert.match(frame, /font-size:13px!important/);
  assert.match(frame, /\.site-chrome \.site-chrome__name\{font-size:22px\}/);
  assert.match(frame, /\.site-chrome \.site-chrome__links a\{font-size:12px!important\}/);
  assert.match(css, /:is\(\.app-shell > \.sidebar, \.site-chrome\) > \.nav-label\{[^}]*font-size:10px/s);
});

test('one shared frame preserves native navigation and the offline standalone', () => {
  const discover = read('index.html'), native = read('whats-new.html');
  assert.match(discover, /<nav class="sidebar" id="sidebar" aria-label="AI Updates primary navigation">/);
  assert.match(discover, /<div id="navigation">/);
  assert.doesNotMatch(discover, /<aside class="sidebar"|<nav id="navigation"/, 'one desktop navigation landmark');
  assert.match(native, /<nav class="site-chrome/);
  assert.match(native, /site-mobile-chrome__nav/);
  assert.match(native, /href="terms\/index\.html" data-search-route="index\.html#\/search"/);
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(read('site-chrome.css')),
    'single-file demo embeds the entire current shared layout contract');
});

test('Discover primary rail uses the native primary-link DOM wrapper without changing SPA routes', () => {
  const discover = read('index.html'), native = read('whats-new.html');
  const main = discover.match(/<div id="navigation"><div class="site-chrome__links">([\s\S]*?)<\/div><details class="nav-more"/)?.[1];
  const staticRail = native.match(/<div class="site-chrome__links">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(main && staticRail, 'both desktop families expose the same link-list structure');
  const discoverLinks = [...main.matchAll(/<a class="nav-link(?: active)?"[^>]*href="([^"]+)"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/g)]
    .map(([, href, label]) => [href.replace(/^#\//, 'index.html#/'), label]);
  const staticLinks = [...staticRail.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)]
    .map(([, href, label]) => [href, label.replaceAll('&amp;', '&')]);
  assert.deepEqual(discoverLinks, staticLinks, 'same seven destinations in the same order');
  const css = read('site-chrome.css');
  assert.match(css, /#navigation > \.site-chrome__links\{display:grid;grid-template-columns:minmax\(0,1fr\);gap:4px/);
  assert.match(read('scripts/site_chrome.py'), /primary_wrapper = '<div class="site-chrome__links">'/);
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(css), 'single-file fallback uses the updated shared stylesheet');
  assert.match(offline, /<div id="navigation"><div class="site-chrome__links">/);
  assert.match(offline, /<nav class="sidebar" id="sidebar" aria-label="AI Updates primary navigation">/);
});


test('Discover and standalone rail share the native More sections disclosure and keyboard styling', () => {
  const discover = read('index.html');
  const native = read('whats-new.html');
  const css = read('site-chrome.css');
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.match(discover, /<details class="nav-more" id="additional-navigation">/);
  assert.match(discover, /<div class="nav-more-links">/);
  assert.match(native, /<details class="site-chrome__more"><summary>More sections<\/summary><div class="site-chrome__more-links">/);
  const unified = css.split('/* atlas-unified-more-disclosure:begin */')[1]
    ?.split('/* atlas-unified-more-disclosure:end */')[0];
  assert.ok(unified, 'shared native disclosure styling exists');
  assert.match(unified, /:is\(#navigation > details\.nav-more, nav\.site-chrome > details\.site-chrome__more\)/);
  assert.match(unified, /min-height:44px/);
  assert.match(unified, /summary:focus-visible/);
  assert.match(unified, /prefers-reduced-motion:reduce/);
  assert.ok(offline.includes(css), 'offline edition uses exact shared disclosure CSS');
  assert.match(offline, /<details class="nav-more" id="additional-navigation">/);
  assert.match(offline, /<div class="nav-more-links">/);
});

test('native editorial families render the shared rail bottom before hydration', () => {
  const paths = [
    'whats-new.html', 'research.html', 'games.html', 'playbooks.html',
    'technologies.html', 'catalog-review.html', 'hardware-review.html', 'demo.html',
  ];
  const discover = read('index.html');
  const script = read('site-theme.js');
  const generator = read('scripts/site_chrome.py');
  const css = read('site-chrome.css');
  assert.match(generator, /def render_static_rail_bottom\(prefix=""/);
  assert.match(generator, /secondary_current=secondary_current, rail_bottom=True/);
  assert.match(script, /const previous = rail\.querySelector\('\.sidebar-bottom'\)/);
  assert.match(script, /if \(previous\) return previous;/);
  assert.match(css, /\.sidebar-bottom\{flex:0 0 auto;width:100%;box-sizing:border-box;padding:20px 12px 0;line-height:1\.55\}/,
    'Both desktop families retain a full-width non-shrinking rail footer with compact shared spacing');
  for (const path of paths) {
    const page = read(path);
    const rail = page.match(/<nav class="site-chrome [^"]+" aria-label="AI Updates primary navigation">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(rail, path + ' has a native global rail');
    assert.equal((rail.match(/class="sidebar-bottom site-chrome__bottom"/g) || []).length, 1, path);
    assert.match(rail, /Research snapshot<small>November 1, 2026<\/small>/, path);
    assert.match(rail, /href="index\.html#\/sources">Coverage & collection status/, path);
    assert.match(rail, /class="sidebar-actions"><span>Curated & sourced<\/span>/, path);
    assert.match(rail, /<details class="site-chrome__more"(?: open)?>/, path);
    assert.match(page, /site-mobile-chrome__nav/, path + ' retains script-free mobile navigation');
  }
  assert.match(discover, /<div class="sidebar-bottom">/, 'Discover retains its original shared rail footer');
});

test('reference landing directories and About expose one shared lower desktop rail without scripts', () => {
  const generator = read('scripts/site_chrome.py');
  const termBuilder = read('scripts/build_term_pages.py');
  const seoBuilder = read('scripts/build_seo.py');
  assert.match(generator, /rail_bottom=False/);
  assert.match(generator, /render_static_rail_bottom\(prefix\) if rail_bottom/);
  assert.match(termBuilder, /rail_bottom=\(path == 'terms\/index\.html' or expanded_concept or first_paint_reference\)/);
  assert.match(seoBuilder, /rail_bottom=True/);
  assert.match(seoBuilder, /topbar_title='About', native_secondary=True, mobile_secondary=True, rail_bottom=True/);
  assert.match(read('site-theme.js'), /const previous = rail\.querySelector\('\.sidebar-bottom'\)/);
  for (const [page, prefix] of [
    ['terms/index.html', '../'],
    ['technology/index.html', '../'],
    ['about.html', ''],
  ]) {
    const html = read(page);
    const rail = html.match(/<nav class="site-chrome term-nav" aria-label="AI Updates primary navigation">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(rail, page + ' has one native desktop navigation landmark');
    assert.equal((html.match(/class="sidebar-bottom site-chrome__bottom"/g) || []).length, 1, page);
    assert.ok(rail.includes('<div class="sidebar-bottom site-chrome__bottom">'), page);
    assert.ok(rail.includes('href="' + prefix + 'index.html#/sources"'), page + ' has a working native sources link');
    assert.ok(rail.includes('<div class="sidebar-actions"><span>Curated & sourced</span>'), page);
    assert.ok(rail.includes('<details class="site-chrome__more"'), page + ' retains all secondary destinations');
    assert.match(html, /<details class="site-mobile-chrome__nav"[^>]*>/, page + ' retains its script-free mobile menu');
  }
});

test('the same generator owns all eight native first-paint rails without fragile closing-tag surgery', () => {
  const generator = read('scripts/site_chrome.py');
  assert.ok(!generator.includes("markup[:-len('</nav>')]"),
    'native pages must not splice inside a generated nav element');
  const { execFileSync } = require('node:child_process');
  const probe = [
    'import sys',
    'from pathlib import Path',
    'sys.path.insert(0, "scripts")',
    'from site_chrome import STANDALONE_NAVS, render_standalone_nav',
    'for page in STANDALONE_NAVS:',
    '    html = Path(page).read_text(encoding="utf-8")',
    '    nav = render_standalone_nav(page)',
    '    assert html.count(nav) == 1, page',
    '    assert nav.count(\'<div class="sidebar-bottom site-chrome__bottom">\') == 1, page',
  ].join('\n');
  execFileSync('python3', ['-c', probe], { cwd: require('node:path').resolve(__dirname, '..'), stdio: 'pipe' });
});


test('first 465 canonical concept references have the shared lower rail at first paint', () => {
  const { createHash } = require('node:crypto');
  const manifest = JSON.parse(read('terms/manifest.json'));
  const cohort = Object.entries(manifest).filter(([id]) => Number(id.slice(4)) <= 465);
  assert.equal(cohort.length, 465, 'bounded cohort leaves stable IDs intact');
  for (const [id, entry] of cohort) {
    const html = read(entry.path);
    const nav = html.match(/<nav class="site-chrome term-nav" aria-label="AI Updates primary navigation">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, id + ' retains the canonical desktop rail');
    assert.equal((nav.match(/class="sidebar-bottom site-chrome__bottom"/g) || []).length, 1, id);
    assert.ok(nav.includes('href="../index.html#/sources">Coverage & collection status'), id);
    assert.equal(createHash('sha256').update(html).digest('hex'), entry.sha256, id);
    assert.equal((html.match(/<footer class="site-chrome__footer">/g) || []).length, 1, id);
  }
});

test('all authored concept guides share first-paint navigation with technology articles', () => {
  const { createHash } = require('node:crypto');
  const manifest = JSON.parse(read('terms/manifest.json'));
  const guides = Object.values(manifest).filter(entry => entry.expanded);
  assert.equal(Object.keys(manifest).length, JSON.parse(read('publication.json')).published_counts.terms, 'preserve all original term IDs and URLs');
  assert.equal(guides.length, JSON.parse(read('publication.json')).encyclopedia.detailed_page_count, 'existing expanded guide family');
  for (const entry of guides) {
    const html = read(entry.path);
    const nav = html.match(/<nav class="site-chrome term-nav" aria-label="AI Updates primary navigation">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, entry.path + ' keeps its native desktop navigation');
    assert.equal((nav.match(/class="sidebar-bottom site-chrome__bottom"/g) || []).length, 1, entry.path);
    assert.match(nav, /href="\.\.\/index\.html#\/sources">Coverage & collection status/, entry.path);
    assert.match(html, /<details class="site-mobile-chrome__nav"/, entry.path + ' keeps no-script mobile menu');
    assert.equal((html.match(/<footer class="site-chrome__footer">/g) || []).length, 1, entry.path);
    assert.equal(createHash('sha256').update(html, 'utf8').digest('hex'), entry.sha256,
      entry.path + ' matches its original stable ID in the integrity manifest');
  }
  const references = Object.entries(manifest).filter(([, entry]) => !entry.expanded);
  const publication = JSON.parse(read('publication.json')), authored = JSON.parse(read('content/term-guides.json'));
  assert.equal(references.length, publication.published_counts.terms - Object.keys(authored).length, 'all unexpanded concept references remain indexed');
  for (const [id, entry] of Object.entries(manifest)) assert.equal(entry.expanded, Object.hasOwn(authored, id), id);
  for (const [id, entry] of references) {
    const html = read(entry.path);
    assert.equal((html.match(/class="sidebar-bottom site-chrome__bottom"/g) || []).length, 1,
      id + ' shares the complete desktop rail on first paint');
    assert.equal(createHash('sha256').update(html, 'utf8').digest('hex'), entry.sha256,
      id + ' preserves exact manifest integrity');
  }
  assert.match(read('scripts/build_term_pages.py'),
    /rail_bottom=\(path == 'terms\/index\.html' or expanded_concept or first_paint_reference\)/,
    'one shared generator controls the entire authored-guide family');
});


test('tablet-native workspace title stays readable beside actual shared search', () => {
  const css = read('site-chrome.css');
  const balanced = css.split('/* atlas-tablet-workspace-title-balance:begin */')[1]
    ?.split('/* atlas-tablet-workspace-title-balance:end */')[0];
  assert.ok(balanced, 'the shared desktop bar owns the tablet balance rule');
  assert.match(balanced, /@media \(min-width:651px\) and \(max-width:1200px\)/);
  assert.match(balanced, /\.site-mobile-chrome__search\{flex-basis:clamp\(184px,calc\(100vw - 528px\),365px\)\}/);
  for (const path of ['whats-new.html', 'research.html', 'playbooks.html'])
    assert.match(read(path), /<span class="site-mobile-chrome__title">/,
      path + ' has a real page title, not a decorative pseudo-label');
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css),
    'offline demo retains the exact revised shared CSS');
});

test('one fixed vertical scrolling rail frame serves both desktop page families', () => {
  const css = read('site-chrome.css');
  const frame = css.split('/* atlas-unified-desktop-rail-frame:begin */')[1].split('/* atlas-unified-desktop-rail-frame:end */')[0];
  const root = frame.match(/:is\(\.app-shell > \.sidebar, \.site-chrome\)\{([^}]+)\}/)[1];
  for (const property of ['position:fixed!important','inset:0 auto 0 0','height:100dvh','display:flex!important','flex-direction:column!important','overflow-x:hidden','overflow-y:auto','overscroll-behavior-y:contain']) assert.ok(root.includes(property),property);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
