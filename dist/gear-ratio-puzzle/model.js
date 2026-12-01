(function exposeGearPuzzle(root, factory) {
  const api = factory();

  if (typeof module === 'object' && module !== null && module.exports) {
    module.exports = api;
  }

  if (root) {
    root.GearPuzzle = api;
  }
})(typeof globalThis === 'object' ? globalThis : this, function createGearPuzzleApi() {
  'use strict';

  const IDLER_TEETH = 18;
  const INPUT_DIRECTION = 'cw';

  function freezePuzzle(puzzle) {
    Object.freeze(puzzle.inputs);
    Object.freeze(puzzle.outputs);
    Object.freeze(puzzle.layouts);
    Object.freeze(puzzle.initial);
    Object.freeze(puzzle.target);
    return Object.freeze(puzzle);
  }

  const puzzles = Object.freeze([
    freezePuzzle({
      id: '01',
      title: '減速のしくみ',
      inputs: [16],
      outputs: [24, 32, 40],
      layouts: ['direct'],
      initial: { input: 16, output: 24, layout: 'direct' },
      target: { numerator: 1, denominator: 2, direction: 'ccw' },
    }),
    freezePuzzle({
      id: '02',
      title: '回転の向き',
      inputs: [20],
      outputs: [24, 30, 40],
      layouts: ['direct', 'idler'],
      initial: { input: 20, output: 24, layout: 'direct' },
      target: { numerator: 1, denominator: 2, direction: 'cw' },
    }),
    freezePuzzle({
      id: '03',
      title: '分数の増速',
      inputs: [18, 24, 30],
      outputs: [16, 20, 24],
      layouts: ['direct', 'idler'],
      initial: { input: 18, output: 16, layout: 'direct' },
      target: { numerator: 3, denominator: 2, direction: 'cw' },
    }),
  ]);

  const puzzleById = new Map(puzzles.map((puzzle) => [puzzle.id, puzzle]));

  function requireObject(value, name) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError(`${name} must be an object`);
    }
  }

  function requirePositiveInteger(value, name) {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new TypeError(`${name} must be a positive safe integer`);
    }
  }

  function validatePuzzle(puzzle) {
    requireObject(puzzle, 'puzzle');
    if (!Array.isArray(puzzle.inputs) || !Array.isArray(puzzle.outputs) || !Array.isArray(puzzle.layouts)) {
      throw new TypeError('puzzle inputs, outputs, and layouts must be arrays');
    }
    if (puzzle.inputs.length === 0 || puzzle.outputs.length === 0 || puzzle.layouts.length === 0) {
      throw new TypeError('puzzle inputs, outputs, and layouts must not be empty');
    }
    puzzle.inputs.forEach((teeth) => requirePositiveInteger(teeth, 'input teeth'));
    puzzle.outputs.forEach((teeth) => requirePositiveInteger(teeth, 'output teeth'));
    puzzle.layouts.forEach((layout) => {
      if (layout !== 'direct' && layout !== 'idler') {
        throw new TypeError(`unsupported layout: ${layout}`);
      }
    });
    requireObject(puzzle.target, 'puzzle target');
    requirePositiveInteger(puzzle.target.numerator, 'target numerator');
    requirePositiveInteger(puzzle.target.denominator, 'target denominator');
    if (puzzle.target.direction !== 'cw' && puzzle.target.direction !== 'ccw') {
      throw new TypeError('target direction must be cw or ccw');
    }
  }

  function validateChoice(choice) {
    requireObject(choice, 'choice');
    requirePositiveInteger(choice.input, 'input teeth');
    requirePositiveInteger(choice.output, 'output teeth');
    if (choice.layout !== 'direct' && choice.layout !== 'idler') {
      throw new TypeError('layout must be direct or idler');
    }
  }

  function validateChoiceForPuzzle(puzzle, choice) {
    validateChoice(choice);
    if (!puzzle.inputs.includes(choice.input)) {
      throw new RangeError(`input teeth ${choice.input} are not available for puzzle ${puzzle.id}`);
    }
    if (!puzzle.outputs.includes(choice.output)) {
      throw new RangeError(`output teeth ${choice.output} are not available for puzzle ${puzzle.id}`);
    }
    if (!puzzle.layouts.includes(choice.layout)) {
      throw new RangeError(`layout ${choice.layout} is not available for puzzle ${puzzle.id}`);
    }
  }

  function gcd(left, right) {
    let a = left;
    let b = right;
    while (b !== 0) {
      const remainder = a % b;
      a = b;
      b = remainder;
    }
    return a;
  }

  function pathFor(choice) {
    validateChoice(choice);

    const path = [{ role: 'input', teeth: choice.input, direction: INPUT_DIRECTION }];
    if (choice.layout === 'idler') {
      path.push({ role: 'idler', teeth: IDLER_TEETH, direction: 'ccw' });
    }
    path.push({
      role: 'output',
      teeth: choice.output,
      direction: choice.layout === 'direct' ? 'ccw' : 'cw',
    });
    return path;
  }

  function evaluate(puzzle, choice) {
    validatePuzzle(puzzle);
    validateChoiceForPuzzle(puzzle, choice);

    const divisor = gcd(choice.input, choice.output);
    const numerator = choice.input / divisor;
    const denominator = choice.output / divisor;
    const direction = pathFor(choice).at(-1).direction;
    const ratioMatches = BigInt(numerator) * BigInt(puzzle.target.denominator)
      === BigInt(puzzle.target.numerator) * BigInt(denominator);
    const directionMatches = direction === puzzle.target.direction;

    return {
      numerator,
      denominator,
      direction,
      ratioMatches,
      directionMatches,
      correct: ratioMatches && directionMatches,
    };
  }

  function copyChoice(choice) {
    return { input: choice.input, output: choice.output, layout: choice.layout };
  }

  function copyResult(result) {
    return result === null ? null : {
      numerator: result.numerator,
      denominator: result.denominator,
      direction: result.direction,
      ratioMatches: result.ratioMatches,
      directionMatches: result.directionMatches,
      correct: result.correct,
    };
  }

  function createSession() {
    const states = new Map(puzzles.map((puzzle) => [puzzle.id, {
      choice: copyChoice(puzzle.initial),
      result: null,
    }]));
    const solved = new Set();
    let selectedId = puzzles[0].id;

    function getSelected() {
      return {
        puzzle: puzzleById.get(selectedId),
        state: states.get(selectedId),
      };
    }

    function snapshot() {
      const { puzzle, state } = getSelected();
      return Object.freeze({
        puzzle,
        choice: Object.freeze(copyChoice(state.choice)),
        result: state.result === null ? null : Object.freeze(copyResult(state.result)),
      });
    }

    return {
      select(id) {
        if (!puzzleById.has(id)) {
          throw new RangeError(`unknown puzzle id: ${id}`);
        }
        selectedId = id;
        return snapshot();
      },

      choose(partialChoice) {
        requireObject(partialChoice, 'choice');
        const { puzzle, state } = getSelected();
        const choice = {
          input: partialChoice.input === undefined ? state.choice.input : partialChoice.input,
          output: partialChoice.output === undefined ? state.choice.output : partialChoice.output,
          layout: partialChoice.layout === undefined ? state.choice.layout : partialChoice.layout,
        };
        validateChoiceForPuzzle(puzzle, choice);
        state.choice = copyChoice(choice);
        state.result = null;
        return snapshot();
      },

      check() {
        const { puzzle, state } = getSelected();
        state.result = evaluate(puzzle, state.choice);
        if (state.result.correct) {
          solved.add(puzzle.id);
        }
        return copyResult(state.result);
      },

      reset() {
        const { puzzle, state } = getSelected();
        state.choice = copyChoice(puzzle.initial);
        state.result = null;
        return snapshot();
      },

      get current() {
        return snapshot();
      },

      get solvedCount() {
        return solved.size;
      },

      isSolved(id) {
        if (!puzzleById.has(id)) {
          throw new RangeError(`unknown puzzle id: ${id}`);
        }
        return solved.has(id);
      },
    };
  }

  return Object.freeze({ puzzles, createSession, evaluate, pathFor });
});
