'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function handler(source) {
  const flash = source.indexOf("if (mode === 'flashcards' && !document.querySelector('dialog[open]')");
  assert.ok(flash >= 0, 'real flashcard keyboard branch');
  const start = source.lastIndexOf("  document.addEventListener('keydown', event => {", flash);
  assert.ok(start >= 0, 'real Games keyboard listener');
  const end = source.indexOf('\n  }', start);
  assert.ok(end > start, 'complete listener body');
  return source.slice(start, end) + '\n  });';
}
function exercise(source, {drawer = false, mode = 'quiz', key = '1', prevented = false} = {}) {
  const calls = [];
  let listener;
  const document = {
    activeElement: {tagName: 'SUMMARY'},
    querySelector: selector => selector === 'details.site-mobile-chrome__nav[open]' && drawer ? {} : null,
    addEventListener: (type, callback) => { assert.equal(type, 'keydown'); listener = callback; }
  };
  vm.runInNewContext(handler(source), {document, mode, questionIndex: 0,
    questions: [{answered: false, answerMode: 'choice', options: [{id: 'a'}]}],
    submitAnswer: answer => calls.push(answer), navigateFlashcards: step => calls.push(step)});
  const event = {key, defaultPrevented: prevented, preventDefault() { this.defaultPrevented = true; }};
  listener(event);
  return {calls, prevented: event.defaultPrevented};
}
for (const file of ['games.js', 'games-tab.js', 'downloads/Atlas_Demo_Offline.html']) {
  test(file + ': open shared navigation prevents background game shortcuts', () => {
    for (const [mode, key] of [['quiz', '1'], ['flashcards', 'ArrowLeft'], ['flashcards', 'ArrowRight']]) {
      const source = read(file);
      assert.deepEqual(exercise(source, {mode, key, drawer: true}), {calls: [], prevented: false});
      assert.deepEqual(exercise(source, {mode, key, prevented: true}), {calls: [], prevented: true});
    }
  });
  test(file + ': closing navigation retains working game shortcuts', () => {
    const source = read(file);
    assert.deepEqual(exercise(source), {calls: ['a'], prevented: true});
    assert.deepEqual(exercise(source, {mode: 'flashcards', key: 'ArrowLeft'}), {calls: [-1], prevented: true});
    assert.deepEqual(exercise(source, {mode: 'flashcards', key: 'ArrowRight'}), {calls: [1], prevented: true});
  });
}
