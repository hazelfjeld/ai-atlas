'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.join(__dirname, '..');
const expected = {
  'calculators.html': ['about.html', 'index.html#/sources'],
  'games.html': ['index.html#/dictionary', 'about.html', 'index.html#/sources'],
  'demo.html': ['https://github.com/hazelfjeld/ai-atlas', 'about.html', 'index.html#/sources'],
  'research.html': ['about.html', 'index.html#/sources'],
  'catalog-review.html': ['https://github.com/hazelfjeld/ai-atlas', 'about.html', 'index.html#/sources'],
  'whats-new.html': ['about.html', 'index.html#/sources'],
  'playbooks.html': ['https://github.com/hazelfjeld/ai-atlas', 'about.html', 'index.html#/sources'],
  'technologies.html': ['https://github.com/hazelfjeld/ai-atlas', 'about.html', 'index.html#/sources'],
};
test('native editorial footers group notes and resource links without loose flex items', () => {
  for (const [route, destinations] of Object.entries(expected)) {
    const html = fs.readFileSync(path.join(root, route), 'utf8');
    const footers = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/g);
    assert.equal(footers?.length, 1, route);
    const footer = footers[0];
    const groups = footer.match(/^<footer class="site-chrome__footer"><span class="site-chrome__footer-note">([^<]+)<\/span> <span class="site-chrome__footer-links">([\s\S]+)<\/span><\/footer>$/);
    assert.ok(groups, route + ': two explicit groups');
    assert.match(groups[1], /[.!?]$/);
    const anchors = [...groups[2].matchAll(/<a href="([^"]+)"[^>]*>[^<]*<\/a>/g)];
    assert.deepEqual(anchors.map(x => x[1]), destinations, route + ': contextual destinations followed by the canonical policy/evidence pair');
    assert.equal(groups[2], anchors.map(x => x[0]).join(' · '), route + ': separators stay within link group');
    assert.ok(html.indexOf(footer) > html.indexOf('</main>'), route + ': native contentinfo outside main');
  }
  const script = [
    'import sys',
    'from pathlib import Path',
    'sys.path.insert(0, "scripts")',
    'from site_chrome import ensure_footer_resources, EDITORIAL_FOOTER_GROUP_PATHS, group_editorial_footer',
    'import re',
    'for route in EDITORIAL_FOOTER_GROUP_PATHS:',
    '    h = Path(route).read_text(encoding="utf-8")',
    '    assert ensure_footer_resources(h, route) == h, route',
    '    footer = re.search(r"<footer\\b[^>]*>[\\s\\S]*?</footer>", h).group()',
    '    assert group_editorial_footer(footer) == footer, route',
    '    pair = \'<a href="about.html">Editorial policy & coverage</a> · <a href="index.html#/sources">Sources & downloads</a>\'',
    '    assert footer.count(pair) == 1, route',
    '    reversed_footer = footer.replace(pair, " · ".join(reversed(pair.split(" · "))))',
    '    assert reversed_footer != footer, route',
    '    assert group_editorial_footer(reversed_footer) == footer, route',
    '    raw = re.sub(r"</?span(?: class=\\"site-chrome__footer-(?:note|links)\\")?>", "", footer)',
    '    assert group_editorial_footer(raw) == footer, route',
  ].join('\n');
  execFileSync('python3', ['-c', script], {cwd:root, stdio:'pipe'});
});

test('reference landings and link-only hardware footer use the same grouping', () => {
  const routes = {
    'about.html': ['about.html', 'index.html#/sources'],
    'terms/index.html': ['../about.html', '../index.html#/sources'],
    'technology/index.html': ['../about.html', '../index.html#/sources'],
    'hardware-review.html': ['catalog-review.html#nov03-queue', 'whats-new.html?date=2026-11-03&amp;revision=4', 'about.html', 'index.html#/sources'],
  };
  for (const [route, destinations] of Object.entries(routes)) {
    const html = fs.readFileSync(path.join(root, route), 'utf8');
    const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];
    const groups = footer?.match(/^<footer class="site-chrome__footer">(?:<span class="site-chrome__footer-note">([^<]+)<\/span> )?<span class="site-chrome__footer-links">([\s\S]+)<\/span><\/footer>$/);
    assert.ok(groups, route);
    assert.equal(Boolean(groups[1]), route !== 'hardware-review.html', route + ': preserve note only where one existed');
    const anchors = [...groups[2].matchAll(/<a href="([^"]+)"[^>]*>[^<]*<\/a>/g)];
    assert.deepEqual(anchors.map(x => x[1]), destinations, route);
    for (const anchor of anchors) {
      if (anchor[1].endsWith('about.html')) assert.match(anchor[0], />Editorial policy & coverage<\/a>$/, route);
      if (anchor[1].endsWith('index.html#/sources')) assert.match(anchor[0], />Sources & downloads<\/a>$/, route);
    }
    assert.equal(groups[2], anchors.map(x => x[0]).join(' · '), route);
    assert.ok(html.indexOf(footer) > html.indexOf('</main>'), route);
  }
  const script = [
    'import sys, re',
    'from pathlib import Path',
    'sys.path.insert(0, "scripts")',
    'from site_chrome import REFERENCE_LANDING_PATHS, group_editorial_footer',
    'for route in REFERENCE_LANDING_PATHS:',
    '    h = Path(route).read_text(encoding="utf-8")',
    '    footer = re.search(r"<footer\\b[^>]*>[\\s\\S]*?</footer>", h).group()',
    '    assert group_editorial_footer(footer) == footer, route',
    '    raw = re.sub(r"</?span[^>]*>", "", footer)',
    '    assert group_editorial_footer(raw) == footer, route',
    '    legacy = raw.replace("Editorial policy & coverage</a>", "Editorial policy</a>").replace("Sources & downloads</a>", "Source registers & downloads</a>")',
    '    assert group_editorial_footer(legacy) == footer, route',
    '    assert group_editorial_footer(group_editorial_footer(legacy)) == footer, route',
  ].join('\n');
  execFileSync('python3', ['-c', script], {cwd:root, stdio:'pipe'});
});
