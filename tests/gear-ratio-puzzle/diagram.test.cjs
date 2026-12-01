'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { puzzles, pathFor } = require('../../src/gear-ratio-puzzle/model.js');

// Record the renderer's SVG output. No layout engine or system font is involved.
class DrawingNode {
  constructor(name) {
    this.name = name;
    this.attributes = {};
    this.children = [];
  }
  setAttribute(key, value) { this.attributes[key] = value; }
  appendChild(child) { this.children.push(child); }
  replaceChildren() { this.children = []; }
}

test('drawing matches the selected path, labels and shaft order for all 27 choices', () => {
  const renderer = fs.readFileSync(path.join(__dirname, '../../src/gear-ratio-puzzle/diagram.js'), 'utf8');
  const drawing = { document: { createElementNS: (_, name) => new DrawingNode(name) } };
  vm.runInNewContext(renderer, drawing);
  const svg = new DrawingNode('svg');
  let count = 0;
  for (const puzzle of puzzles) {
    for (const input of puzzle.inputs) for (const output of puzzle.outputs) for (const layout of puzzle.layouts) {
      const train = pathFor({ input, output, layout });
      drawing.drawGearTrain(svg, train);
      const gears = svg.children.filter((node) => node.attributes.class === 'gear');
      assert.deepEqual(gears.map((gear) => gear.attributes['data-role']), train.map((gear) => gear.role));
      assert.deepEqual(gears.map((gear) => gear.attributes['data-direction']), train.map((gear) => gear.direction));
      const labels = svg.children.filter((node) => node.attributes.class === 'gear-teeth-label');
      assert.deepEqual(labels.map((node) => parseInt(node.textContent, 10)), train.map((gear) => gear.teeth));
      const centers = labels.map((label) => Number(label.attributes.x));
      assert.ok(centers.every((x, i) => x > 0 && x < 620 && (!i || x > centers[i - 1])));
      for (const gear of gears) {
        const outline = gear.children.find((node) => node.attributes.class === 'gear-teeth').attributes.d;
        assert.ok(outline.endsWith('Z') && !/NaN|Infinity/.test(outline));
      }
      count++;
    }
  }
  assert.equal(count, 27);
});
