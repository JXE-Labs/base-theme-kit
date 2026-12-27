import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { test } from 'node:test';
import { open, render } from './helpers.mjs';

const blocks = globSync('blocks/*.liquid', { cwd: new URL('../', import.meta.url).pathname });

// The Theme Editor offers every block on every page, so `product` is often missing
for (const file of blocks) {
  test(`${file} is safe on a page without a product`, async () => {
    const page = await open(render(file, { blocks_html: '' }));
    assert.equal(await page.locator(':is(h1, h2, h3, button, label):empty').count(), 0);
    assert.equal(await page.locator('form[action$="/product"], [data-variants], [data-product-price]').count(), 0);
  });
}
