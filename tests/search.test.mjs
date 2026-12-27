import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filters, product } from './fixtures.mjs';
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

const search = {
  performed: true,
  terms: 'red & blue',
  results_count: 1,
  results: [{ ...product(), object_type: 'product' }],
  filters,
  sort_options: [{ value: 'relevance', name: 'Relevance' }, { value: 'price-ascending', name: 'Price, low to high' }],
  default_sort_by: 'relevance',
};
const searchPage = (extra) => render('sections/main-search.liquid', { search: { ...search, ...extra } });
const path = '/search?q=red+%26+blue';

test('search results can be filtered without losing the search words or sort order', async () => {
  const page = await open(searchPage({ sort_by: 'price-ascending' }), { path });
  await page.locator('summary', { hasText: 'Color' }).click();
  await page.getByLabel('Red').check();
  await page.getByRole('button', { name: 'Apply' }).filter({ visible: true }).click();
  await page.waitForURL(/filter/);
  const params = new URL(page.url()).searchParams;
  assert.deepEqual([params.get('q'), params.get('filter.Color'), params.get('sort_by')], ['red & blue', 'Red', 'price-ascending']);
});

test('search results can be sorted', async () => {
  const page = await open(searchPage(), { path });
  await page.getByLabel('Sort by').selectOption('price-ascending');
  await page.waitForURL(/sort_by=price-ascending/);
  assert.equal(new URL(page.url()).searchParams.get('q'), 'red & blue');
});

test('filters that leave no search results can be cleared', async () => {
  const [first, ...rest] = filters;
  const page = await open(searchPage({ results_count: 0, results: [], filters: [{ ...first, active_values: [first.values[0]] }, ...rest] }), { path });
  await page.getByRole('link', { name: 'Clear all' }).click();
  await page.waitForLoadState();
  const url = new URL(page.url());
  assert.deepEqual([url.pathname, [...url.searchParams]], ['/search', [['q', 'red & blue']]]);
});
