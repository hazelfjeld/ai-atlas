'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

// Discover announces the active workspace after hash navigation. Native
// workspaces must offer equivalent context before hydration and without JS.
const workspaces = {
  'demo.html': 'Guided demo',
  'research.html': 'Research library',
  'catalog-review.html': 'Catalog review',
  'hardware-review.html': 'Hardware evidence',
  'games.html': 'Games',
  'technologies.html': 'Technology profiles',
  'playbooks.html': 'Playbooks',
  'whats-new.html': 'What’s New Today',
};

test('shared native mobile navigation announces its workspace without JavaScript', () => {
  const discover = read('app.js');
  assert.match(discover, /'Toggle navigation · '\s*\+\s*currentName/);
  for (const [route, title] of Object.entries(workspaces)) {
    const html = read(route);
    const toggles = [...html.matchAll(/<summary class="[^"]*site-mobile-chrome__toggle" aria-label="([^"]+)"/g)];
    assert.equal(toggles.length, 1, route + ': one shared mobile toggle');
    assert.equal(toggles[0][1], 'Toggle navigation · ' + title,
      route + ': announces the current workspace before hydration');
    assert.match(html, /<nav class="site-chrome [^"]+" aria-label="AI Updates primary navigation">/,
      route + ': desktop primary landmark remains');
    assert.match(html, /href="terms\/index\.html" data-search-route="index\.html#\/search"/,
      route + ': browse fallback and enhanced search routes remain usable');
    assert.equal((html.match(/<details class="[^"]*site-mobile-chrome__nav"/g) || []).length, 1,
      route + ': exactly one native mobile navigation drawer');
  }
});

test('shared build-time menu normalization remains idempotent', () => {
  const check = [
    'import sys',
    'from pathlib import Path',
    'sys.path.insert(0, "scripts")',
    'from site_chrome import normalize_standalone_chrome',
    'for p in ' + JSON.stringify(Object.keys(workspaces)) + ':',
    '    html = Path(p).read_text(encoding="utf-8")',
    '    assert normalize_standalone_chrome(html, p) == html, p',
  ].join('\n');
  execFileSync('python3', ['-c', check], {cwd: root, stdio: 'pipe'});
});

test('Discover first-paint mobile context matches standalone pages without scripts', () => {
  const bar = 'class="site-mobile-chrome discover-mobile-chrome" aria-label="AI Updates mobile header" data-page-label="Discover"';
  const toggle = '<summary class="site-mobile-chrome__toggle"><span aria-hidden="true">☰</span><span class="atlas-hash-menu-name">Toggle navigation · ';
  const defaultContext = '<span class="atlas-hash-context"><span class="atlas-hash-default">Discover</span>';
  for (const route of ['index.html', 'downloads/Atlas_Demo_Offline.html']) {
    const html = read(route);
    assert.equal(html.split(bar).length - 1, 1, route + ': Discover title on first paint');
    assert.equal(html.split(toggle + defaultContext).length - 1, 1, route + ': one real accessible menu label');
    assert.equal(html.split(defaultContext).length - 1, 2, route + ': menu and breadcrumb share the same context');
    assert.ok(html.includes('href="#/overview" aria-current="page"'),
      route + ': initial active discovery topic remains For you');
    const fallback = html.split('<!-- atlas-nojs-primary-hash-routes:begin -->')[1]
      .split('<!-- atlas-nojs-primary-hash-routes:end -->')[0];
    const rows = [...fallback.matchAll(/<section class="notice" id="\/([a-z]+)"><div role="heading" aria-level="1" aria-current="location">([^<]+)<\/div>/g)];
    assert.equal(rows.length, 13, route + ': all original fallback routes preserved');
    const style = html.split('<!-- atlas-native-hash-context:begin -->')[1]
      .split('<!-- atlas-native-hash-context:end -->')[0];
    assert.ok(style.includes('.atlas-hash-context [data-atlas-hash-context]{display:none}'));
    assert.ok(style.includes('html:has(.nojs-primary-routes > .notice:target) .atlas-hash-context > .atlas-hash-default{display:none}'));
    const names = [...html.matchAll(/<span data-atlas-hash-context="([^"]+)">([^<]+)<\/span>/g)];
    for (const [, key, label] of rows) {
      assert.equal(names.filter(([, keys, name]) => keys.split(' ').includes(key) && name === label).length, 2,
        route + ': both real context labels match the native heading for ' + key);
      assert.ok(style.includes('.notice[id="/' + key + '"]:target) .atlas-hash-context > [data-atlas-hash-context~="' + key + '"]{display:inline}'),
        route + ': native target selects the right label for ' + key);
    }
  }
  const source = read('scripts/site_chrome.py');
  assert.ok(source.includes('mobile_classes="site-mobile-chrome discover-mobile-chrome"') &&
    source.includes('page_label="Discover"') &&
    source.includes('return sync_discover_hash_context(normalized)'),
    'the shared renderer regenerates the contextual names');
  const check = [
    'import sys',
    'from pathlib import Path',
    'sys.path.insert(0, "scripts")',
    'from site_chrome import normalize_discover_sidebar, sync_discover_hash_context',
    'html = Path("index.html").read_text(encoding="utf-8")',
    'import json',
    'counts = json.loads(Path("publication.json").read_text())["published_counts"]',
    'assert normalize_discover_sidebar(html, counts["terms"], counts["technologies"]) == html',
    'for p in ("index.html", "downloads/Atlas_Demo_Offline.html"):',
    '    content = Path(p).read_text(encoding="utf-8")',
    '    assert sync_discover_hash_context(content) == content, p',
  ].join('\n');
  execFileSync('python3', ['-c', check], {cwd: root, stdio: 'pipe'});
  const app = read('app.js');
  assert.ok(app.includes('mobileHeading.dataset.pageLabel=currentName;'),
    'real hash navigation must keep updating the canonical title');
  assert.ok(app.includes("'Toggle navigation · '+currentName"),
    'real hash navigation must keep updating the accessible menu label');
});
