'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { assets, destination } = require('../../src/gear-ratio-puzzle/build.cjs');
const { puzzles, pathFor, evaluate } = require('../../src/gear-ratio-puzzle/model.js');
const source = path.resolve(__dirname, '../../src/gear-ratio-puzzle');

test('distribution contains exactly the runtime files and matches source byte for byte', () => {
  assert.deepEqual(fs.readdirSync(destination).sort(), [...assets].sort());
  for (const file of assets) {
    assert.deepEqual(fs.readFileSync(path.join(destination, file)), fs.readFileSync(path.join(source, file)), file);
  }
});

test('the entry point loads only local classic scripts, inline symbols and local CSS', () => {
  const html = fs.readFileSync(path.join(destination, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(destination, 'puzzle.css'), 'utf8');
  const references = [...html.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"/g)].map((match) => match[1]);
  assert.deepEqual(references.filter((ref) => ref !== 'data:,' && !ref.startsWith('#')).sort(),
    assets.filter((name) => name !== 'index.html').sort());
  const symbolIds = new Set([...html.matchAll(/<symbol id="([^"]+)"/g)].map((match) => match[1]));
  for (const ref of references.filter((value) => value.startsWith('#'))) assert.ok(symbolIds.has(ref.slice(1)));
  assert.doesNotMatch(html, /<form\b|<iframe\b|<base\b|\bon(?:load|click|error|change)\s*=|\bsrcset\s*=/i);
  assert.doesNotMatch(css, /@import|url\s*\(/i);
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  for (const directive of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'"]) {
    assert.ok(policy.split('; ').includes(directive), directive);
  }
  assert.doesNotMatch(policy, /unsafe-|https?:|\*/);
  for (const asset of assets.filter((name) => name.endsWith('.js'))) {
    const js = fs.readFileSync(path.join(destination, asset), 'utf8');
    assert.doesNotMatch(js, /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|caches|serviceWorker|Worker|importScripts|requestAnimationFrame|setInterval)\b|document\.cookie/, asset);
  }
});

test('every choice describes one connected external mesh path with the evaluated net rotation', () => {
  let count = 0;
  for (const puzzle of puzzles) {
    for (const input of puzzle.inputs) for (const output of puzzle.outputs) for (const layout of puzzle.layouts) {
      const choice = { input, output, layout };
      const train = pathFor(choice);
      const result = evaluate(puzzle, choice);
      assert.deepEqual(train.map((gear) => gear.role), layout === 'direct' ? ['input', 'output'] : ['input', 'idler', 'output']);
      assert.equal(train[0].teeth, input);
      assert.equal(train.at(-1).teeth, output);
      if (layout === 'idler') assert.equal(train[1].teeth, 18);
      let numerator = 1n;
      let denominator = 1n;
      for (let i = 1; i < train.length; i++) {
        assert.notEqual(train[i].direction, train[i - 1].direction);
        numerator *= BigInt(train[i - 1].teeth);
        denominator *= BigInt(train[i].teeth);
      }
      assert.equal(numerator * BigInt(result.denominator), denominator * BigInt(result.numerator));
      assert.equal(train.at(-1).direction, result.direction);
      count++;
    }
  }
  assert.equal(count, 27);
});
