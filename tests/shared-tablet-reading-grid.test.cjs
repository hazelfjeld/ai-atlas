const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('Rich editorial cards share the existing narrow desktop workspace breakpoint', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-tablet-reading-grid:begin */')[1]?.split('/* atlas-tablet-reading-grid:end */')[0];
  assert.ok(block);
  assert.match(block, /@media \(min-width:651px\) and \(max-width:850px\)\{/);
  const rule = block.match(/\.app-shell :is\(\.featured-story,\.discovery-grid,\.discover-rail\),[\s\S]*?\{\s*grid-template-columns:minmax\(0,1fr\);\s*\}/)?.[0];
  assert.ok(rule);
  for (const selector of ['.site-static-fallback__stories', '.shell:has(> .site-chrome.nav) .grid', '.tech-shell #tech-results', '.playbook-shell #playbook-results', '.shell:has(> .site-chrome.top) #edition-content .cards', '.shell:has(> .site-chrome.top) > main > header#main', '.shell:has(> .site-chrome.research-site-chrome) #results']) assert.ok(rule.includes(selector), selector);
  assert.match(block, /\.term-shell \.reference-grid\{\s*grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,220px\),1fr\)\);/);
  assert.ok(!/display\s*:\s*none/.test(block));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css), 'offline carries exact shared CSS');
});

test('The daily archive follows the shared tablet reading grid with usable filter controls', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-tablet-reading-grid:begin */')[1].split('/* atlas-tablet-reading-grid:end */')[0];
  assert.ok(block.includes('.shell:has(> .site-chrome.top) > main > header#main{gap:16px}'));
  assert.ok(block.includes('.shell:has(> .site-chrome.top) #edition-refine > .controls{grid-template-columns:repeat(2,minmax(0,1fr))}'));
  const archive = read('whats-new.html');
  assert.match(archive, /<details class="edition-filter-disclosure" id="edition-refine" open>/);
  assert.ok(archive.includes('id="edition-content"'));
  assert.ok(read('whats-new.js').includes("element('div',undefined,'cards')"));
});
