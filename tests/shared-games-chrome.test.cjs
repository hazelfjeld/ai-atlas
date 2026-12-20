'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const primary = ['Discover','What’s New Today','Concept dictionary','Technology profiles','Games','Playbooks','About'];
const links = html => [...html.matchAll(/<a href="([^"]+)"(?: aria-current="[^"]+")?>([^<]+)<\/a>/g)].map(m => [m[1],m[2]]);
test('standalone Games and daily archive reuse the same primary desktop and mobile destinations', () => {
  const games=read('games.html'), news=read('whats-new.html');
  const desktop=html => html.match(/<div class="site-chrome__links">([\s\S]*?)<\/div>/)?.[1];
  const mobile=html => html.match(/<nav class="[^"]*site-mobile-chrome__menu" aria-label="AI Updates sections">([\s\S]*?)<\/nav>/)?.[1];
  for(const [route,html,active] of [['Games',games,'Games'],['News',news,'What’s New Today']]) {
    assert.match(html, /href="site-chrome\.css"/, route+' must load the shared styles');
    assert.match(html, /class="[^"]*site-mobile-chrome"/,route+' must use shared mobile controls');
    const d=desktop(html),m=mobile(html);
    assert.ok(d&&m,route+' must expose desktop and mobile menus before JavaScript');
    assert.deepEqual(links(d).map(x=>x[1]),primary);
    const nested = m.match(/<details class="site-mobile-chrome__more">[\s\S]*?<\/details>/g) || [];
    assert.equal(nested.length, 1, route+' ships one script-free secondary menu');
    assert.equal((nested[0].match(/<a href=/g) || []).length, 8,
                 route+' ships eight secondary links without duplicates');
    assert.deepEqual(links(m.replace(nested[0], '')).map(x=>x[1]),primary);
    assert.equal((m.match(/aria-current="page"/g)||[]).length,1);
    assert.match(m,new RegExp('aria-current="page">'+active+'<\\/a>'));
    assert.match(html, /href="terms\/index\.html" data-search-route="index\.html#\/search"/,route+' browse and search must navigate to real features');
  }
  assert.ok(!games.includes('class="masthead"'),'Games must not retain disconnected alternate header');
  assert.match(games, /class="site-chrome games-site-chrome"/);
  assert.match(games, /id="games-mobile-nav"/);
});
test('shared mobile chrome has native keyboard controls and touch-sized navigation', () => {
  const css=read('site-chrome.css');
  for(const cls of ['site-mobile-chrome','site-mobile-chrome__toggle','site-mobile-chrome__menu','site-mobile-chrome__search'])
    assert.ok(css.includes('.'+cls+'{'),cls+' has shared styling');
  assert.match(css,/\.site-mobile-chrome__toggle\{[^}]*min-height:44px/);
  assert.match(css,/\.site-mobile-chrome__menu a\{[^}]*min-height:44px/);
  assert.match(css,/\.site-mobile-chrome__search\{[^}]*min-height:44px/);
  assert.match(css, /\.site-mobile-chrome a:focus-visible,\.site-mobile-chrome summary:focus-visible/);
  assert.match(css, /@media print\{\.site-mobile-chrome\{display:none!important\}\}/);
});
test('standalone Games participates in the workspace theme choice without depending on localStorage', () => {
  const games=read('games.js'),html=read('games.html'),shared=read('site-theme.js');
  assert.doesNotMatch(games,/theme-toggle|atlas\.theme/, 'Game engine does not own appearance');
  assert.match(shared,/button\.setAttribute\('aria-pressed', String\(theme === 'dark'\)\)/);
  assert.match(shared,/if \(themePersistenceAllowed\) \{\s*try \{ localStorage\.setItem\('atlas\.theme', chosen\)/);
  assert.match(shared,/document\.addEventListener\('DOMContentLoaded', \(\) => \{[\s\S]*?bindSharedPrimaryAppearance\(\)/);
  assert.match(shared,/localStorage\.getItem\('atlas\.theme'\)/);
  assert.match(shared,/if \(savedTheme === 'dark' \|\| savedTheme === 'light'\)/);
  assert.equal((html.match(/<script src="site-theme\.js"><\/script>/g)||[]).length,1);
  assert.ok(html.indexOf('<script src="site-theme.js"></script>')<html.indexOf('href="games.css"'), 'saved theme is applied before CSS paint');
});

test('secondary static destinations are identified in the shared rail before hydration', () => {
  for (const [file, href, name] of [
    ['demo.html', 'demo.html', 'Guided professor demo'],
  ]) {
    const html = read(file);
    const current = '<a href="' + href + '" aria-current="location">' + name + '</a>';
    assert.equal(html.split(current).length - 1, 2, file + ' marks desktop and mobile current location');
    assert.match(html, /<details class="site-chrome__more" open>/, file + ' expands the desktop secondary group');
    assert.match(html, /<details class="site-mobile-chrome__more" open>/, file + ' expands native mobile More sections');
  }
  const directory=read('terms/index.html');
  assert.equal(directory.split('href="../index.html#/dictionary" aria-current="location">Concept dictionary').length-1,2);
  assert.match(directory, /<details class="site-chrome__more">/);
  assert.match(directory, /<details class="site-mobile-chrome__more">/);
  const css=read('site-chrome.css');
  assert.ok(css.includes('.site-chrome__more-links a:hover,.site-chrome__more-links a[aria-current]'), 'active secondary rail uses the shared visible selection');
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css), 'offline chrome remains the exact shared stylesheet');
});

test('Games keeps canonical script-free policy links without duplicating the native app footer', () => {
  const games=read('games.html'), app=read('index.html');
  const footer=games.match(/<footer class="site-chrome__footer">([\s\S]*?)<\/footer>/)?.[1] || '';
  assert.ok(footer, 'standalone Games has one native footer');
  assert.equal(footer.split('href="about.html"').length-1, 1,
               'standalone Games has a script-free policy destination');
  assert.equal(footer.split('href="index.html#/sources"').length-1, 1,
               'standalone Games retains source coverage');
  const appFooter = '<footer class="main-footer site-chrome__footer">';
  assert.ok(app.includes(appFooter), 'native workspace keeps its canonical shared footer');
  assert.ok(app.indexOf(appFooter) > app.indexOf('</main>'),
            'native workspace footer is now a global contentinfo landmark');
  const policyLinks = html => {
    const footers = [...html.matchAll(/<footer class="main-footer site-chrome__footer">([\s\S]*?)<\/footer>/g)];
    assert.equal(footers.length, 1, 'exactly one global app footer');
    return links(footers[0][1]).filter(([, label]) => label === 'Editorial policy & coverage');
  };
  assert.deepEqual(policyLinks(app), [['about.html', 'Editorial policy & coverage']],
            'native workspace already provides exactly one canonical policy link');
  const canonical=read('scripts/site_chrome.py');
  assert.ok(!canonical.includes('if path == "games.html":'),
            'Games footer follows the shared resource synchronizer');
  const install=read('scripts/install_games_workspace.py');
  assert.ok(install.includes('body = body.replace(') &&
            install.includes('Editorial policy & coverage</a>'),
            'native Games deliberately omits the redundant link');
  assert.ok(!read('games-tab.js').includes('Editorial policy & coverage'),
            'generated native module remains free of duplicated shell policy links');
  assert.deepEqual(policyLinks(read('downloads/Atlas_Demo_Offline.html')),
            [['#/sources', 'Editorial policy & coverage']],
            'offline app keeps exactly one canonical policy link with its bundled route');
});

test('standalone editorial footers use the shared policy label and retain sources', () => {
  for (const file of [
    'demo.html', 'research.html', 'catalog-review.html', 'hardware-review.html',
    'games.html', 'technologies.html', 'playbooks.html', 'whats-new.html'
  ]) {
    const footer = read(file).match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0] || '';
    assert.ok(footer, file + ' exposes a script-free footer');
    assert.equal(
      (footer.match(/<a href="about\.html">Editorial policy &(?:amp;)? coverage<\/a>/g) || []).length,
      1, file + ' uses the same visible editorial-policy destination'
    );
    assert.match(footer, /href="index\.html#\/sources"/,
                 file + ' retains its source/coverage destination');
  }
  const generator = read('scripts/site_chrome.py');
  assert.ok(generator.includes('for url, label in footer_labels:') &&
            generator.includes('assert count <= 1'),
    'the shared generator normalizes canonical labels and rejects duplicate resource links');
});

test('standalone Games reuses the shared in-main script-free fallback, never an endless loader', () => {
  const html = read('games.html');
  const main = html.indexOf('<main id="main" tabindex="-1">');
  const end = html.indexOf('</main>', main);
  const fallback = html.indexOf('<section class="site-static-fallback" id="scriptfree-games-catalog"', main);
  const loader = html.indexOf('<div id="load-status" class="notice site-info-callout"', main);
  assert.ok(main >= 0 && fallback > main && loader > fallback && end > loader,
    'Games must render its native reference fallback before the JS-only loading state inside main');
  const section = html.slice(fallback, html.indexOf('</section>', fallback));
  assert.ok(!html.includes('<noscript><section class="site-static-fallback"'),
    'Fallback must remain visible if scripts are enabled but unavailable');
  assert.doesNotMatch(section, /<section[^>]*\bhidden\b/);
  const ui = read('games.js');
  const verified = ui.indexOf('const data = await window.ATLAS_READY;');
  const render = ui.indexOf("$('games').hidden = false; refreshPool();", verified);
  const handoff = ui.indexOf("$('scriptfree-games-catalog').hidden = true;", render);
  const failure = ui.indexOf('} catch(error) {', render);
  assert.ok(verified >= 0 && render > verified && handoff > render && failure > handoff,
    'Hide the fallback only after the verified deck has rendered successfully');
  assert.equal(ui.split("$('scriptfree-games-catalog').hidden = true;").length, 2);
  for (const href of ['terms/index.html', 'technology/index.html']) {
    assert.ok(section.includes('href="' + href + '"'), 'Fallback must retain ' + href);
    assert.ok(fs.existsSync(path.join(__dirname, '..', href)), 'Fallback target missing ' + href);
  }
  assert.ok(html.includes('class="catalog-badge"'));
  assert.match(read('games.css'), /:root:not\(\.atlas-games-reader-started\) :is\(\.catalog-badge,#load-status\)\{display:none!important\}/,
    'Script-free visitors should not see a permanently checking concept count');
  assert.doesNotMatch(html, /\bsite-js-only\b/, 'Games readiness must be independent of shared appearance');
  assert.ok(!html.slice(end).includes('<noscript>'),
    'The fallback belongs in the main content landmark, not after it');
});

test('shared listing shells expose their existing footer as a contentinfo landmark', () => {
  for (const file of ['playbooks.html', 'technologies.html']) {
    const html = read(file);
    const mainClose = html.indexOf('</main>');
    const footerOpen = html.indexOf('<footer class="site-chrome__footer">');
    const footerClose = html.indexOf('</footer>');
    assert.equal((html.match(/<main\b/g) || []).length, 1, file + ' keeps one main');
    assert.equal((html.match(/<footer\b/g) || []).length, 1, file + ' keeps one site footer');
    assert.ok(mainClose >= 0 && footerOpen > mainClose && footerClose > footerOpen,
      file + ' must keep its shared global contentinfo footer outside the article landmark');
    assert.match(html.slice(mainClose, footerOpen), /^<\/main>\s*$/,
      file + ' footer directly follows main');
    assert.match(html.slice(footerClose), /^<\/footer>\s*<\/div>/,
      file + ' footer keeps the existing width-limited content shell');
    assert.match(html.slice(footerOpen, footerClose), /href="about\.html"/);
    assert.match(html.slice(footerOpen, footerClose), /href="index\.html#\/sources"/);
  }
});

test('native Games generation strips only the standalone script-free fallback', () => {
  const standalone = read('games.html');
  const native = read('games-tab.js');
  const main = standalone.match(/<main id="main"(?: tabindex="-1")?>([\s\S]*?)<\/main>/);
  assert.ok(main, 'standalone Games main is required for native generation');
  const fallback = /<section class="site-static-fallback" id="scriptfree-games-catalog"[^>]*>[\s\S]*?<\/section>\n?/g;
  assert.equal([...main[1].matchAll(fallback)].length, 1,
    'script-free fallback must appear exactly once on the standalone Games page');
  const globalFooter = standalone.match(/<\/main>\s*<footer class="site-chrome__footer">([\s\S]*?)<\/footer>/);
  assert.ok(globalFooter, 'standalone Games footer remains global and native view still preserves its guidance');
  let body = (main[1] + '<footer class="site-chrome__footer">' + globalFooter[1] + '</footer>\n')
    .replaceAll('href="index.html#/', 'href="#/')
    .replace('Scores and missed concepts stay in this tab’s memory.',
      'Leaving Games ends the current round. Best times stay in this browser tab’s memory.')
    .replace(' · <a href="about.html">Editorial policy & coverage</a>', '')
    .replace(fallback, '');
  const embedded = native.match(/html: \(\) => ("(?:\\.|[^"\\])*"),\s*mount/);
  assert.ok(embedded, 'native Games exposes an embedded deterministic template');
  assert.equal(JSON.parse(embedded[1]), '<div class="atlas-games">' + body + '</div>',
    'native Games must remain byte-reproducible from standalone source without no-JS-only content');
  assert.match(JSON.parse(embedded[1]), /<footer class="site-chrome__footer"><span class="site-chrome__footer-note">[^<]+<\/span> <span class="site-chrome__footer-links">/);
  assert.match(JSON.parse(embedded[1]), /href="#\/sources">Sources & downloads<\/a>/);
  assert.ok(!native.includes('scriptfree-games-catalog'),
    'native app must not embed a redundant standalone fallback');
  assert.ok(read('scripts/install_games_workspace.py').includes('fallback_count == 1'),
    'generator must fail rather than silently drifting when the fallback changes');
});

test('Games status reuses the shared evidence callout in standalone, embedded and offline modes', () => {
  const html = read('games.html');
  const native = read('games-tab.js');
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.match(html, /<div id="load-status" class="notice site-info-callout" role="status">/);
  const embedded = native.match(/html: \(\) => ("(?:\\.|[^"\\])*"),\s*mount/);
  assert.ok(embedded);
  assert.match(JSON.parse(embedded[1]), /<div id="load-status" class="notice site-info-callout" role="status">/);
  assert.ok(offline.includes(embedded[1]), 'offline Games uses the same generated status markup');
  const shared = read('site-chrome.css');
  const block = shared.split('/* atlas-shared-evidence-callouts:begin */')[1].split('/* atlas-shared-evidence-callouts:end */')[0];
  assert.match(block, /\.site-info-callout,[\s\S]*?background:var\(--accent-soft/);
  assert.match(block, /color:var\(--ink/);
  assert.match(block, /border-left:4px solid var\(--atlas-info-accent\)/);
  assert.match(block, /color:var\(--atlas-info-accent\)/);
  assert.match(read('games.js'), /retry\.onclick = \(\) => location\.reload\(\)/);
});
