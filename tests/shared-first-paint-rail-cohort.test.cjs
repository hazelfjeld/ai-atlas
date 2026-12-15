'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const manifest = JSON.parse(read('terms/manifest.json'));
const links = html => {
  const chunk = html.match(/<div class="site-chrome__links">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(chunk, 'canonical navigation links present');
  return [...chunk.matchAll(/<a\b[^>]*>([^<]+)<\/a>/g)].map(m => m[1]);
};

test('concept references through MLD-1345 share Discover first-paint rail without scripts', () => {
  // Verify the actual original generated pages, not a hard-coded upper bound in the builder.
  const technology = read('technology/TECH-0216-pytorch.html');
  assert.ok(read('index.html').includes('class="sidebar-bottom"'),
    'Discover exposes reference sidebar bottom');
  const expectedLabels = links(technology);
  assert.equal(expectedLabels.length, 7);
  for (let i = 454; i <= 1345; i++) {
    const id = 'MLD-' + String(i).padStart(4, '0');
    const entry = manifest[id];
    assert.ok(entry, id + ' retains its stable route');
    const html = read(entry.path);
    const digest = crypto.createHash('sha256').update(Buffer.from(html, 'utf8')).digest('hex');
    assert.equal(digest, entry.sha256, id + ' must match integrity ledger');
    const rail = html.match(/<nav class="site-chrome term-nav"[^>]*>([\s\S]*?)<\/nav><main class="term-shell">/)?.[1];
    assert.ok(rail, id + ' has a single global nav outside its main landmark');
    assert.equal((rail.match(/sidebar-bottom site-chrome__bottom/g) || []).length, 1, id);
    assert.ok(rail.includes('href="../index.html#/sources"'), id);
    assert.deepEqual(links(html), expectedLabels, id + ' has canonical Discover link order');
    assert.ok(rail.includes('aria-current="location">Concept dictionary'), id);
    assert.ok(!rail.includes('aria-current="page"'), id + ' parent is not the article URL');
    assert.equal((html.match(/<main\b/g) || []).length, 1, id);
    assert.equal((html.match(/<footer\b/g) || []).length, 1, id);
    assert.ok(html.includes('<a class="skip" href="#main">'), id);
    assert.ok(html.includes('href="../terms/index.html" data-search-route="../index.html#/search"'), id);
  }
  for (let i = 1; i <= 1345; i++) {
    assert.ok(manifest['MLD-' + String(i).padStart(4, '0')], 'preserved original concept ' + i);
  }
  assert.equal(Object.keys(manifest).length, JSON.parse(read('publication.json')).published_counts.terms,
    'manifest covers every published concept, including future additions');
});

test('new concept references use the shared native rail and contextual mobile toggle at generation time', () => {
  const script = [
    'import sys',
    'sys.path.insert(0, "scripts")',
    'from build_term_pages import shell, render_reference_breadcrumb',
    'title = "Future test concept"',
    'body = render_reference_breadcrumb("Concept encyclopedia", title) + \'<header class="hero"><h1>Future test concept</h1></header>\'',
    'html = shell(title, body, "terms/MLD-1346-future-test-concept.html", "Synthetic generator regression fixture", native_concept_article=True)',
    'assert html.count(\'class="sidebar-bottom site-chrome__bottom"\') == 1',
    'assert html.count(\'aria-label="Toggle navigation · Future test concept"\') == 1',
    'assert html.count(\'<main class="term-shell">\') == 1',
    'assert html.count(\'<footer class="site-chrome__footer">\') == 1',
  ].join('\n');
  execFileSync('python3', ['-c', script], {cwd:root, stdio:'pipe'});
});

test('dictionary metadata reflects the published catalog count', () => {
  const count = Object.keys(manifest).length.toLocaleString('en-US');
  assert.ok(read('terms/index.html').includes('AI Concept Dictionary: ' + count + ' Terms'));
  assert.ok(read('terms/index.html').includes('Explore ' + count + ' AI, machine learning'));
  assert.match(read('scripts/build_term_pages.py'), /term_count = f'\{len\(terms\):,\}'/);
});
