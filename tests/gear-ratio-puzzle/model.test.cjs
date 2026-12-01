'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const GearPuzzle = require('../../src/gear-ratio-puzzle/model.js');

function gcd(a, b) {
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return a;
}

test('publishes the three authored puzzle definitions', () => {
  assert.deepEqual(GearPuzzle.puzzles.map(({ id, title, inputs, outputs, layouts, initial, target }) => ({
    id, title, inputs: [...inputs], outputs: [...outputs], layouts: [...layouts],
    initial: { ...initial }, target: { ...target },
  })), [
    {
      id: '01', title: '減速のしくみ', inputs: [16], outputs: [24, 32, 40], layouts: ['direct'],
      initial: { input: 16, output: 24, layout: 'direct' },
      target: { numerator: 1, denominator: 2, direction: 'ccw' },
    },
    {
      id: '02', title: '回転の向き', inputs: [20], outputs: [24, 30, 40], layouts: ['direct', 'idler'],
      initial: { input: 20, output: 24, layout: 'direct' },
      target: { numerator: 1, denominator: 2, direction: 'cw' },
    },
    {
      id: '03', title: '分数の増速', inputs: [18, 24, 30], outputs: [16, 20, 24], layouts: ['direct', 'idler'],
      initial: { input: 18, output: 16, layout: 'direct' },
      target: { numerator: 3, denominator: 2, direction: 'cw' },
    },
  ]);
  assert.equal(Object.isFrozen(GearPuzzle.puzzles), true);
  assert.equal(Object.isFrozen(GearPuzzle.puzzles[0].initial), true);
});

test('exposes the API on a classic browser script global', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/gear-ratio-puzzle/model.js'), 'utf8');
  const browserGlobal = {};
  vm.runInNewContext(source, browserGlobal);
  assert.equal(typeof browserGlobal.GearPuzzle.createSession, 'function');
  assert.equal(browserGlobal.GearPuzzle.puzzles.length, 3);
});

test('pathFor uses an inline 18-tooth idler and alternates directions by mesh', () => {
  assert.deepEqual(GearPuzzle.pathFor({ input: 16, output: 32, layout: 'direct' }), [
    { role: 'input', teeth: 16, direction: 'cw' },
    { role: 'output', teeth: 32, direction: 'ccw' },
  ]);
  assert.deepEqual(GearPuzzle.pathFor({ input: 20, output: 40, layout: 'idler' }), [
    { role: 'input', teeth: 20, direction: 'cw' },
    { role: 'idler', teeth: 18, direction: 'ccw' },
    { role: 'output', teeth: 40, direction: 'cw' },
  ]);
  assert.throws(() => GearPuzzle.pathFor({ input: 0, output: 32, layout: 'direct' }), TypeError);
});

test('evaluates every available tooth and layout combination exactly', () => {
  for (const puzzle of GearPuzzle.puzzles) {
    for (const input of puzzle.inputs) {
      for (const output of puzzle.outputs) {
        for (const layout of puzzle.layouts) {
          const divisor = gcd(input, output);
          const numerator = input / divisor;
          const denominator = output / divisor;
          const direction = layout === 'direct' ? 'ccw' : 'cw';
          const ratioMatches = numerator * puzzle.target.denominator
            === puzzle.target.numerator * denominator;
          const directionMatches = direction === puzzle.target.direction;

          assert.deepEqual(GearPuzzle.evaluate(puzzle, { input, output, layout }), {
            numerator,
            denominator,
            direction,
            ratioMatches,
            directionMatches,
            correct: ratioMatches && directionMatches,
          }, `${puzzle.id}: ${input}/${output} ${layout}`);
        }
      }
    }
  }
});

test('finds the authored correct choices, including both valid speed-up pairs', () => {
  const [slowdown, direction, speedup] = GearPuzzle.puzzles;
  assert.equal(GearPuzzle.evaluate(slowdown, { input: 16, output: 32, layout: 'direct' }).correct, true);
  assert.equal(GearPuzzle.evaluate(direction, { input: 20, output: 40, layout: 'idler' }).correct, true);
  assert.equal(GearPuzzle.evaluate(speedup, { input: 24, output: 16, layout: 'idler' }).correct, true);
  assert.equal(GearPuzzle.evaluate(speedup, { input: 30, output: 20, layout: 'idler' }).correct, true);
  assert.equal(GearPuzzle.evaluate(speedup, { input: 18, output: 16, layout: 'idler' }).ratioMatches, false);
});

test('rejects choices outside a puzzle definition', () => {
  const puzzle = GearPuzzle.puzzles[0];
  assert.throws(() => GearPuzzle.evaluate(puzzle, { input: 20, output: 32, layout: 'direct' }), RangeError);
  assert.throws(() => GearPuzzle.evaluate(puzzle, { input: 16, output: 32, layout: 'idler' }), RangeError);
  assert.throws(() => GearPuzzle.evaluate(null, { input: 16, output: 32, layout: 'direct' }), TypeError);
});

test('session keeps each puzzle choice and result separate across edits and selection', () => {
  const session = GearPuzzle.createSession();
  assert.equal(session.current.puzzle.id, '01');
  assert.equal(session.current.result, null);

  assert.deepEqual(session.check(), {
    numerator: 2, denominator: 3, direction: 'ccw',
    ratioMatches: false, directionMatches: true, correct: false,
  });
  session.choose({ output: 32 });
  assert.equal(session.current.result, null);
  assert.deepEqual(session.check(), {
    numerator: 1, denominator: 2, direction: 'ccw',
    ratioMatches: true, directionMatches: true, correct: true,
  });
  assert.equal(session.isSolved('01'), true);
  assert.equal(session.solvedCount, 1);

  session.select('02');
  assert.deepEqual(session.current.choice, { input: 20, output: 24, layout: 'direct' });
  assert.equal(session.current.result, null);
  session.choose({ output: 40, layout: 'idler' });
  session.check();
  assert.equal(session.isSolved('02'), true);
  assert.equal(session.solvedCount, 2);

  session.select('01');
  assert.deepEqual(session.current.choice, { input: 16, output: 32, layout: 'direct' });
  assert.equal(session.current.result.correct, true);
  session.choose({ output: 40 });
  assert.equal(session.current.result, null);
  assert.equal(session.isSolved('01'), true);
  assert.equal(session.solvedCount, 2);

  session.reset();
  assert.deepEqual(session.current.choice, { input: 16, output: 24, layout: 'direct' });
  assert.equal(session.current.result, null);
  assert.equal(session.isSolved('01'), true);
  assert.equal(session.solvedCount, 2);

  session.select('02');
  assert.deepEqual(session.current.choice, { input: 20, output: 40, layout: 'idler' });
  assert.equal(session.current.result.correct, true);
});

test('session snapshots do not expose mutable choice or result state', () => {
  const session = GearPuzzle.createSession();
  const before = session.current;
  assert.throws(() => { before.choice.output = 32; }, TypeError);
  session.choose({ output: 32 });
  const result = session.check();
  result.correct = false;
  assert.equal(session.current.choice.output, 32);
  assert.equal(session.current.result.correct, true);
});

test('session rejects unknown puzzle ids and unavailable choices', () => {
  const session = GearPuzzle.createSession();
  assert.throws(() => session.select('99'), RangeError);
  assert.throws(() => session.isSolved('99'), RangeError);
  assert.throws(() => session.choose({ output: 22 }), RangeError);
  assert.throws(() => session.choose({ layout: 'idler' }), RangeError);
});
