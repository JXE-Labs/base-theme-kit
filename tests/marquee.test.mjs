import assert from 'node:assert/strict';
import { test } from 'node:test';
import { desktop, open, read, render } from './helpers.mjs';

const { settings, blocks, block_order: order } = JSON.parse(read('templates/index.json')).sections.marquee;
const marquee = (count = order.length) =>
  render('sections/marquee.liquid', { settings, blocks: order.slice(0, count).map((id) => blocks[id]) });
const wide = { viewport: { width: 2560, height: 900 } };

for (const count of [1, 4]) {
  test(`the marquee never scrolls blank space into view: ${count} item(s)`, async () => {
    const page = await open(marquee(count), { device: wide });
    const half = await page.locator('.jxe-marquee__track > *').first().evaluate((node) => node.getBoundingClientRect().width);
    assert.ok(half >= 2560, `one half is ${half}px wide on a 2560px screen`);
  });
}

test('the marquee can be paused by keyboard', async () => {
  const page = await open(marquee(), { device: desktop });
  const state = () => page.locator('.jxe-marquee__track').evaluate((node) => getComputedStyle(node).animationPlayState);
  assert.equal(await state(), 'running');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  assert.equal(await state(), 'paused');
  await page.keyboard.press('Space');
  assert.equal(await state(), 'running');
});

test('reduced motion shows the items once, still, without a pause control', async () => {
  const page = await open(marquee(), { reducedMotion: 'reduce' });
  assert.equal(await page.getByText('Fast dispatch').filter({ visible: true }).count(), 1);
  assert.equal(await page.locator('.jxe-marquee__track').evaluate((node) => getComputedStyle(node).animationName), 'none');
  assert.equal(await page.getByRole('checkbox').count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
