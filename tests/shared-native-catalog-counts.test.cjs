'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const script = read('site-theme.js');
const block = script.match(/\/\* atlas-native-catalog-counts:begin \*\/\s*const counts = (\{[^\n]+\});\s*\/\* atlas-native-catalog-counts:end \*\//);
const counts = JSON.parse(read('publication.json')).published_counts;

test('native rail counts are generated from the published catalog and bundled offline', () => {
  assert.ok(block);
  assert.deepEqual(JSON.parse(block[1]), {
    'index.html#/dictionary': counts.terms,
    'index.html#/technologies': counts.technologies,
    'index.html#/safety': counts.alerts,
    'index.html#/papers': counts.papers,
    'research.html': counts.papers,
  });
  const css = read('site-chrome.css');
  assert.match(css, /#navigation > \.site-chrome__links > a\.nav-link > \.nav-count,\s*\.site-chrome \.site-chrome__links a\[data-atlas-catalog-count\]::after\{/);
  assert.match(css, /#navigation > details\.nav-more \.nav-more-links a\.nav-link > \.nav-count,\s*\.site-chrome \.site-chrome__more-links a\[data-atlas-catalog-count\]::after,/);
  assert.match(css, /content:attr\(data-atlas-catalog-count\)/);
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes(css));
  assert.ok(offline.includes(block[0]));
  assert.match(script, /syncSharedNativeCatalogCounts\(desktopPrimary\)/);
  assert.ok(script.includes("syncSharedNativeCatalogCounts(desktopRail?.querySelector?.('.site-chrome__more-links'));"));
});

test('shared native enhancement preserves destination labels, routes and active state', () => {
  const fn = script.slice(script.indexOf('function syncSharedRailCount('),
    script.indexOf("document.addEventListener('DOMContentLoaded', () => {\n  // Discover has no native"));
  const make = (href, label) => {
    const attrs = {href, 'aria-current': 'page'};
    return {attrs, textContent:label, getAttribute:key=>attrs[key], setAttribute:(key,value)=>{attrs[key]=value;}};
  };
  const dictionary = make('../index.html#/dictionary', 'Concept dictionary');
  const technology = make('index.html#/technologies', 'Technology profiles');
  const safety = make('../index.html#/safety', 'Safety observatory');
  const legacyResearch = make('index.html#/papers', 'Research library');
  const nativeResearch = make('../research.html', 'Research library');
  const notebook = make('index.html#/saved', 'Your notebook');
  const games = make('index.html#/games', 'Games');
  const external = make('https://example.com/index.html#/dictionary', 'External');
  const links = [dictionary, technology, safety, legacyResearch, nativeResearch, notebook, games, external];
  const context = {primary:{querySelectorAll:()=>links}};
  vm.runInNewContext(fn+'\nsyncSharedNativeCatalogCounts(null);\nsyncSharedNativeCatalogCounts(primary);\nsyncSharedNativeCatalogCounts(primary);', context);
  for (const [link,count] of [[dictionary,counts.terms],[technology,counts.technologies],[safety,counts.alerts],[legacyResearch,counts.papers],[nativeResearch,counts.papers]]) {
    const formatted = count.toLocaleString('en-US');
    assert.equal(link.attrs['data-atlas-catalog-count'], formatted);
    assert.equal(link.attrs['aria-label'],link.textContent);
    assert.equal(link.attrs['aria-description'],formatted+' catalog records');
    assert.equal(link.attrs['aria-current'],'page');
  }
  assert.equal(dictionary.attrs.href,'../index.html#/dictionary');
  assert.equal(technology.attrs.href,'index.html#/technologies');
  assert.equal(safety.attrs.href,'../index.html#/safety');
  assert.equal(legacyResearch.attrs.href,'index.html#/papers');
  assert.equal(nativeResearch.attrs.href,'../research.html');
  assert.equal(notebook.attrs['data-atlas-catalog-count'],undefined);
  assert.equal(games.attrs['data-atlas-catalog-count'],undefined);
  assert.equal(external.attrs['data-atlas-catalog-count'],undefined);
});

test('native first-paint rail shares the same count values and badge slot as hydration', () => {
  const css = read('site-chrome.css');
  const offline = read('downloads/Atlas_Demo_Offline.html');
  const selectorBlock = css.split('/* atlas-native-count-selector:begin */')[1].split('/* atlas-native-count-selector:end */')[0];
  const contentBlock = css.split('/* atlas-native-count-content:begin */')[1].split('/* atlas-native-count-content:end */')[0];
  const nativeSelector = routes => '  :is(.site-chrome .site-chrome__links,.site-chrome .site-chrome__more-links) a:not([data-atlas-catalog-count]):is(' +
    routes.flatMap(route => ['', '../'].map(prefix => "[href='" + prefix + route + "']")).join(',') + ')::after';
  const generated = JSON.parse(block[1]);
  assert.equal(selectorBlock.trim(), (nativeSelector(Object.keys(generated)) + ',').trim());
  assert.equal(contentBlock.trim(), Object.entries(generated).map(([route, count]) =>
    nativeSelector([route]) + '{content:' + JSON.stringify(count.toLocaleString('en-US')) + ' / "";}').join('\n').trim());
  assert.ok(offline.includes(css), 'offline must embed the exact shared CSS, including first-paint counts');
  assert.match(read('scripts/build_seo.py'), /sync_native_catalog_counts_css\(synced_css, \*catalog_counts\)/);
  assert.match(read('scripts/site_chrome.py'), /counts = native_catalog_counts\(term_count, tech_count, alert_count, paper_count\)/);
});


test('native catalog destination counts agree with the manifest before JavaScript, including offline', () => {
  for (const file of ['index.html', 'downloads/Atlas_Demo_Offline.html']) {
    const html = read(file);
    const native = html.split('<!-- atlas-nojs-primary-hash-routes:begin -->')[1].split('<!-- atlas-nojs-primary-hash-routes:end -->')[0];
    const technology = native.match(/<section class="notice" id="\/technologies">.*?<p>Browse ([\d,]+) existing profiles and their linked references without JavaScript\.<\/p>/);
    assert.equal(technology?.[1], counts.technologies.toLocaleString('en-US'), file);
    for (const route of ['dictionary', 'terms']) {
      const section = native.split('id="/' + route + '"')[1].split('</section>')[0];
      assert.ok(section.includes('Explore all ' + counts.terms.toLocaleString('en-US') + ' existing concepts'), file + ': ' + route);
    }
  }
});


test('Discover and native rails share stable accessible destination names and current count descriptions', () => {
  const fn = script.slice(script.indexOf('function syncSharedRailCount('),
    script.indexOf("document.addEventListener('DOMContentLoaded', () => {\n  // Discover has no native"));
  const make = () => ({attrs:{'aria-current':'page'},setAttribute(k,v){this.attrs[k]=v;}});
  const native = make(), spa = make(), badge = make();
  vm.runInNewContext(fn + `
    syncSharedRailCount(native, 1421, 'Concept dictionary');
    syncSharedRailCount(spa, 1421, 'Concept dictionary', badge);
    syncSharedRailCount(spa, 1422, 'Concept dictionary', badge);
    syncSharedRailCount(spa, 0, 'Your notebook', badge, 'saved records');
  `, {native,spa,badge});
  assert.equal(native.attrs['aria-label'],'Concept dictionary');
  assert.equal(native.attrs['aria-description'],'1,421 catalog records');
  assert.equal(native.attrs['data-atlas-catalog-count'],'1,421');
  assert.equal(spa.attrs['aria-label'],'Your notebook');
  assert.equal(spa.attrs['aria-description'],'0 saved records');
  assert.equal(badge.textContent,'0');
  assert.equal(badge.attrs['aria-hidden'],'true');
  assert.equal(spa.attrs['aria-current'],'page');
  assert.equal(native.attrs['aria-current'],'page');
  assert.match(read('app.js'), /window\.syncSharedRailCount\(link,count,label,counter/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(fn));
});
