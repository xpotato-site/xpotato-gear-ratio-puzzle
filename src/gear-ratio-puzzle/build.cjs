'use strict';

const fs = require('node:fs');
const path = require('node:path');

const assets = Object.freeze(['index.html', 'puzzle.css', 'model.js', 'diagram.js', 'app.js']);
const destination = path.resolve(__dirname, '../../dist/gear-ratio-puzzle');

function build(check = false) {
  for (const target of [path.dirname(destination), destination]) {
    const entry = fs.lstatSync(target, {throwIfNoEntry: false});
    if (entry && !entry.isDirectory()) throw Error('Expected directory: ' + target);
  }
  const entries = fs.existsSync(destination) ? fs.readdirSync(destination, {withFileTypes: true}) : [];
  const unexpected = entries.filter((entry) => !entry.isFile() || !assets.includes(entry.name));
  if (unexpected.length) throw Error('Unexpected dist entries: ' + unexpected.map(e => e.name).join(', '));
  const changed = assets.filter((name) => !entries.some(e => e.name === name) ||
    !fs.readFileSync(path.join(__dirname, name)).equals(fs.readFileSync(path.join(destination, name))));
  if (check) {
    if (changed.length) throw Error('Missing or different assets: ' + changed.join(', '));
    console.log('Verified ' + assets.length + ' byte-identical assets.');
  } else {
    fs.mkdirSync(destination, {recursive: true});
    for (const name of changed) fs.copyFileSync(path.join(__dirname, name), path.join(destination, name));
    console.log('Copied ' + changed.length + ' of ' + assets.length + ' assets.');
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  try {
    if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) throw Error('Usage: node build.cjs [--check]');
    build(args.length === 1);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
module.exports = { assets, destination };
