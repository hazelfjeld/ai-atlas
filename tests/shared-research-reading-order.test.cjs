'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

function node(tag, text, cls) {
  return {tag, text, cls, children: [], append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; }, showModal() { this.open = true; }};
}

test('native research and safety records put evidence before bibliographic metadata', () => {
  const source = read('checkpoint.js');
  const renderer = source.slice(source.indexOf('function recordLabel('), source.indexOf('function render('));
  const manifest = JSON.parse(read('publication.json'));
  for (const file of manifest.files) for (const record of JSON.parse(read(file.path))) {
    const body = node('body'), heading = node('heading'), dialog = node('dialog');
    const element = node;
    function block(title, text, cls) { const n = node('section', title, cls); n.append(node('p', text)); return n; }
    const context = {record, element, block, link: (url, text) => ({url, text}),
      document: {createTextNode: text => text}, $: id => ({'detail-body':body,'detail-heading':heading,detail:dialog})[id]};
    const renderedCard = vm.runInNewContext('let recordReturnFocus;\n' + renderer + '\nshowRecord(record); card(record);', context);
    const expectedLabel = record.kind || record.review_status || 'Review status unavailable';
    assert.equal(heading.children.at(-1).text, expectedLabel, record.id);
    assert.equal(renderedCard.children[0].children[0].text, expectedLabel, record.id);
    assert.equal(vm.runInNewContext("recordLabel({})", context), 'Review status unavailable');
    const items = body.children;
    const expected = ['Summary', ...(record.why_it_matters ? ['Why it matters'] : []), 'Limitations & context'];
    assert.equal(items[0].cls, 'dialog-actions', record.id);
    assert.deepEqual(items.slice(1, 1 + expected.length).map(x => x.text), expected, record.id);
    assert.equal(items[1].children[0].text, record.summary, record.id);
    const caveat = items[expected.length];
    assert.equal(caveat.cls, 'caveat', record.id);
    assert.equal(caveat.children[0].text, record.caveat, record.id);
    assert.ok(items.slice(1 + expected.length).some(x => x.cls === 'metadata'), record.id);
    if (record.authors) assert.ok(items.some(x => x.text === 'Authors'), record.id);
    if (record.publisher) assert.ok(items.some(x => x.text === 'Reporting organization'), record.id);
    const sources = items.find(x => x.text === 'Original sources');
    const links = (record.sources || [{url: record.source_url}, {url: record.pdf_url}]).filter(x => x.url);
    assert.deepEqual(sources.children.slice(1).map(x => x.children[0].url), links.map(x => x.url), record.id);
    assert.deepEqual(JSON.parse(items.at(-1).children[1].text), record, record.id);
    assert.equal(dialog.open, true, record.id);
  }
});
