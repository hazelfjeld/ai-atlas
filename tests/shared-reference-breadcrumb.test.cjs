'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');

test('all generated reference details reuse the native parent breadcrumb with the original skip target', () => {
  const concepts = Object.values(JSON.parse(read('terms/manifest.json')));
  const technologies = fs.readdirSync(path.join(root,'technology'))
    .filter(name => /^TECH-\d+-.+\.html$/.test(name)).map(name => ({path:'technology/'+name}));
  assert.equal(concepts.length,JSON.parse(fs.readFileSync(path.join(root, 'publication.json'), 'utf8')).published_counts.terms);
  assert.equal(technologies.length,JSON.parse(read('publication.json')).published_counts.technologies);
  for (const item of [...concepts,...technologies]) {
    const html = read(item.path);
    if(item.sha256) assert.equal(crypto.createHash('sha256').update(html).digest('hex'),item.sha256,item.path);
    const label = item.path.startsWith('terms/') ? 'Concept encyclopedia' : 'Technologies';
    const title = html.match(/<header class="hero" id="main" tabindex="-1">[\s\S]*?<h1>([^<]+)<\/h1>/)?.[1];
    assert.ok(title,item.path);
    const breadcrumb = '<p class="breadcrumb-links"><a href="../index.html">Home</a> / <a href="index.html">'+label+'</a> / <span aria-current="page">'+title+'</span></p>';
    assert.equal(html.split(breadcrumb).length-1,1,item.path);
    assert.ok(html.includes('<main class="term-shell">'+breadcrumb+'<header class="hero" id="main" tabindex="-1">'),item.path);
    assert.ok(fs.existsSync(path.join(root,path.dirname(item.path),'index.html')),item.path);
    assert.ok(html.includes('href="../terms/index.html" data-search-route="../index.html#/search"'),item.path);
  }
  for(const route of ['terms/index.html','technology/index.html']) assert.doesNotMatch(read(route), /<p class="breadcrumb-links">/);
  for(const builder of ['scripts/build_term_pages.py','scripts/build_seo.py']) assert.match(read(builder), /body = render_reference_breadcrumb\(/);
});
