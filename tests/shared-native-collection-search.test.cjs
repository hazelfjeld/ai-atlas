const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../core.js');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const techSource = read('technologies.js'), playSource = read('playbooks.js');
const tech = JSON.parse(read('data/technologies-01.json'));
const play = JSON.parse(read('data/playbooks-01.json'));
const norm = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

function nativeMatcher(source, name, shared, updates = {}) {
  const start = source.indexOf('function '+name+'(');
  const end = source.indexOf('\nfunction render', start);
  assert.ok(start >= 0 && end > start, 'Use the actual standalone matcher');
  return Function('window', 'norm', 'releaseUpdates',
    source.slice(start,end)+'\nreturn '+name+';')({AtlasCore:shared},norm,updates);
}

test('Native Technology and Playbooks load and call the existing shared search core', () => {
  for (const [page, reader] of [['technologies.html','technologies.js'],['playbooks.html','playbooks.js']]) {
    const html=read(page), shared=html.indexOf('<script defer src="core.js">');
    assert.ok(shared >= 0 && shared < html.indexOf('<script defer src="'+reader+'">'));
  }
  assert.ok(techSource.includes('technologyMatches(r,query)'));
  assert.ok(playSource.includes('playbookMatches(r,query)'));
  let calls=0;
  const shared={matches: (record,query) => {calls++; return core.matches(record,query);}};
  assert.ok(nativeMatcher(techSource,'technologyMatches',shared)(tech[0],tech[0].id));
  assert.ok(nativeMatcher(playSource,'playbookMatches',shared)(play[0],play[0].id));
  assert.equal(calls,2);
});

test('Published stable IDs, linked IDs and ordinary matching queries agree with the workspace', () => {
  for (const [source, name, rows, type] of [
    [techSource,'technologyMatches',tech,'technologies'],
    [playSource,'playbookMatches',play,'playbooks'],
  ]) {
    const matches=nativeMatcher(source,name,core);
    const fallback=nativeMatcher(source,name,null);
    for (const row of rows) {
      const title=row.name||row.title;
      const record={...row,_type:type,_title:title};
      for (const q of [row.id,title,row.id.toLowerCase(),row.id+' '+title.split(' ')[0],
        ...(row.concept_ids||[]).slice(0,2),...(row.technology_ids||[]).slice(0,2),'']) {
        assert.ok(core.matches(record,q),row.id+' '+q);
        assert.ok(matches(row,q),row.id+' '+q+' shared');
        assert.ok(fallback(row,q),row.id+' '+q+' interrupted core');
      }
      assert.equal(matches(row,'no-such-atlas-match-987654'),false);
      assert.equal(fallback(row,'no-such-atlas-match-987654'),false);
    }
  }
});

test('Technology keeps native release notes and literal punctuation searchable', () => {
  const row={...tech[0],what:'He said "quoted phrase".'};
  const updates={[row.id]:[{summary:'synthetic release annotation',version:'ZQ-7'}]};
  for (const shared of [core,null]) {
    const match=nativeMatcher(techSource,'technologyMatches',shared,updates);
    assert.ok(match(row,row.id+' ZQ-7'));
    assert.ok(match(row,'synthetic release annotation'));
    assert.ok(match(row,'"quoted phrase"'));
  }
});
