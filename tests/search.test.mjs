import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open, render } from './helpers.mjs';

const suggest = (products) => ({ '/search/suggest.json': { resources: { results: { products, collections: [] } } } });

test('search suggestions say "From" only when variant prices differ', async () => {
  const item = { url: '/p', image: '//shop.test/img/main.jpg', price: '10.00', price_min: '10.00' };
  const products = [{ ...item, title: 'Cap', price_max: '10.00' }, { ...item, title: 'Shirt', price_max: '50.00' }];
  const page = await open(`${render('snippets/search-drawer.liquid')}<button data-dialog-open="jxe-search-drawer">Find</button>`, { api: suggest(products) });
  await page.getByText('Find').click();
  await page.getByRole('searchbox').pressSequentially('shirt');
  assert.match(await page.getByRole('link', { name: 'Cap' }).innerText(), /Cap\s+\$10\.00/);
  assert.match(await page.getByRole('link', { name: 'Shirt' }).innerText(), /Shirt\s+From \$10\.00/);
});
