'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const { assets, destination } = require('../../src/gear-ratio-puzzle/build.cjs');

function resolvePlaywright() {
  for (const name of ['playwright', 'playwright-core']) {
    try { return require.resolve(name); }
    catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  }
}

const playwright = resolvePlaywright();
const root = process.env.GEAR_QA_TEMP_ROOT;
const skip = !playwright ? 'Optional local Playwright package unavailable'
  : !root ? 'Set GEAR_QA_TEMP_ROOT to the registered task temporary directory' : false;

test('local Chromium: 320px, desktop, native targets, keyboard retry and offline file access', { skip }, async () => {
  assert.ok(path.isAbsolute(root) && fs.statSync(root).isDirectory());
  const tempKeys = ['TEMP', 'TMP', 'TMPDIR'];
  const previous = tempKeys.map((key) => process.env[key]);
  for (const key of tempKeys) process.env[key] = root;
  let browser, context, page;
  try {
    const { chromium } = require(playwright);
    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.GEAR_QA_CHROMIUM || undefined,
      args: ['--disable-background-networking', '--no-first-run'],
    });
    context = await browser.newContext({ viewport: { width: 320, height: 780 }, offline: true, serviceWorkers: 'block' });
    const allowed = new Set(assets.map((name) => pathToFileURL(path.join(destination, name)).href));
    const unexpected = [];
    context.on('request', (request) => {
      if (!allowed.has(request.url()) || request.method() !== 'GET') unexpected.push(request.method() + ' ' + request.url());
    });
    page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(pathToFileURL(path.join(destination, 'index.html')).href);
    const check = page.locator('#check');
    const feedback = page.locator('#feedback');
    for (const width of [320, 1180]) {
      await page.setViewportSize({ width, height: 780 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      for (const id of ['01', '02', '03']) {
        await page.locator('#puzzle-' + id).click();
        const boxes = await page.locator('button, input, summary:visible').evaluateAll((nodes) => nodes.map((node) => {
          const { width, height } = node.getBoundingClientRect();
          return { id: node.id || node.tagName, width, height };
        }));
        for (const box of boxes) assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify(box));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
    }
    await page.locator('#puzzle-02').click();
    assert.equal(await page.locator('#hint').isVisible(), false);
    await check.click();
    assert.match(await feedback.innerText(), /速さが違います/);
    assert.match(await feedback.innerText(), /向きが違います/);
    await page.locator('#output-24').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#output-40').isChecked(), true);
    await check.focus();
    await page.keyboard.press('Enter');
    assert.match(await feedback.innerText(), /速さは一致/);
    assert.match(await feedback.innerText(), /向きが違います/);
    await page.locator('#layout-idler').check();
    await check.click();
    assert.match(await feedback.innerText(), /正解/);
    assert.match(await feedback.innerText(), /約分/);
    assert.match(await page.locator('#train-description').textContent(), /中間は18歯/);
    await page.locator('#reset').click();
    assert.equal(await page.locator('#output-24').isChecked(), true);
    assert.match(await page.locator('#progress-text').textContent(), /1\s*\/\s*3/);
    await page.reload();
    assert.match(await page.locator('#progress-text').textContent(), /0\s*\/\s*3/);
    assert.deepEqual(unexpected, []);
    assert.deepEqual(errors, []);
  } finally {
    try {
      try { if (page) await page.close(); }
      finally { if (context) await context.close(); }
    } finally {
      try { if (browser) await browser.close(); }
      finally {
        tempKeys.forEach((key, index) => {
          if (previous[index] === undefined) delete process.env[key];
          else process.env[key] = previous[index];
        });
      }
    }
  }
});
