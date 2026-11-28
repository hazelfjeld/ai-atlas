'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const read = route => fs.readFileSync(path.join(root, route));
const publication = JSON.parse(read('publication.json'));
const manifest = JSON.parse(read('terms/manifest.json'));
test('every generated concept and technology detail uses the shared script-free footer', () => {
  const concepts = Object.values(manifest);
  const technologies = fs.readdirSync(path.join(root, 'technology'))
    .filter(name => /^TECH-\d+-.+\.html$/.test(name))
    .map(name => ({path:'technology/'+name}));
  assert.equal(concepts.length, publication.published_counts.terms);
  assert.equal(technologies.length, publication.published_counts.technologies);
  assert.equal(new Set(concepts.map(x=>x.path)).size, concepts.length);
  assert.ok(concepts.some(x=>x.expanded) && concepts.some(x=>!x.expanded));
  for (const item of [...concepts, ...technologies]) {
    const route = item.path;
    const bytes = read(route);
    const html = bytes.toString('utf8');
    if (item.sha256) assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), item.sha256, route);
    const footers = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/g);
    assert.equal(footers?.length, 1, route);
    const footer = footers[0];
    assert.ok(html.indexOf('</main>') > 0 && html.indexOf(footer) > html.indexOf('</main>'), route);
    const groups = footer.match(/^<footer class="site-chrome__footer"><span class="site-chrome__footer-note">([^<]+)<\/span> <span class="site-chrome__footer-links">([\s\S]+)<\/span><\/footer>$/);
    assert.ok(groups, route);
    assert.match(groups[1], route.startsWith('terms/') ? /Imported references retain their prior review labels.*external references require internet/ : /Imported evidence labels are preserved/, route);
    assert.equal(groups[2], '<a href="../about.html">Editorial policy & coverage</a> · <a href="../index.html#/sources">Sources & downloads</a>', route);
  }
});
