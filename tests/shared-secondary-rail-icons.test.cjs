const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('native secondary rail masks reuse every Discover icon, with research alias and offline parity', () => {
  const html = read('index.html');
  const nav = html.split('<details class="nav-more"')[1].split('</details>')[0];
  const rows = [...nav.matchAll(/<a class="nav-link" data-(?:view|static)="([^"]+)"[^>]*>(.*?)<\/a>/g)];
  assert.equal(rows.length, 8);
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-rail-icons:begin */')[1].split('/* atlas-rail-icons:end */')[0];
  assert.match(block, /@media \(min-width:651px\)/);
  const masks = [...block.matchAll(/(\.site-chrome \.site-chrome__more-links a\[href\$="[^"]+"\](?:,\.site-chrome \.site-chrome__more-links a\[href\$="[^"]+"\])?)\{--atlas-rail-icon:url\("(data:image\/svg\+xml,[^"]+)"\)\}/g)];
  assert.equal(masks.length, 7);
  for (let i=0; i<7; i++) {
    const svg = rows[i][2].match(/<svg\b[^>]*>.*?<\/svg>/)[0];
    const expected = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor','black');
    assert.equal(decodeURIComponent(masks[i][2].split(',')[1]), expected, rows[i][1]);
  }
  assert.ok(masks[1][1].includes('href$="research.html"') && masks[1][1].includes('href$="index.html#/papers"'));
  assert.doesNotMatch(rows[7][2], /<svg\b/);
  assert.match(block, /a:not\(\[download\]\)::before\{content:"";display:block;flex:0 0 17px/);
  assert.match(block, /a\[aria-current\]:not\(\[download\]\)::before\{background:#d9a16f;opacity:1\}/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
