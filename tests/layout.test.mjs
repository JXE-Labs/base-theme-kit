import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cart, collection, filters, line, links, product, variant } from './fixtures.mjs';
import { open, render } from './helpers.mjs';

const picture = { src: '/img/hero.jpg', width: 2000, height: 1500 };
const long = 'Unbleached heavyweight organic linen overshirt, Donaudampfschifffahrtsgesellschaft edition';
const item = product([variant(1, [long, 'S']), variant(2, ['Blue', 'M'])], { title: long });
const country = (iso_code) => ({ iso_code, name: 'South Georgia & South Sandwich Islands', currency: { iso_code: 'GBP', symbol: '£' } });
const content = `<h2>${long}</h2><table><tr>${`<td>${long}</td>`.repeat(4)}</tr></table><img src="/img/a.jpg" width="1600" height="900"><iframe width="800"></iframe><pre><code>${long} ${long}</code></pre>`;

const pages = {
  header: render('sections/header.liquid', { settings: { menu: links('Shop'), logo: picture, logo_width: 240 }, cart: { item_count: 120 } }),
  hero: render('sections/hero.liquid', { settings: { image: picture, heading: long } }),
  product: render('sections/main-product.liquid', {
    product: item,
    blocks_html: ['product-title', 'product-price', 'variant-picker', 'buy-buttons'].map((name) => render(`blocks/${name}.liquid`, { product: item })).join(''),
  }),
  collection: render('sections/main-collection.liquid', { collection: collection({ title: long, products: [item, item] }) }),
  search: render('sections/main-search.liquid', {
    search: { performed: true, terms: long, results_count: 1, results: [{ ...item, object_type: 'product' }], filters, sort_options: collection().sort_options },
  }),
  cart: render('sections/main-cart.liquid', { cart: cart(line('a', { product: { title: long }, variant: { title: long } })) }),
  page: render('sections/main-page.liquid', { page: { title: long, content } }),
  footer: render('sections/footer.liquid', { localization: { available_countries: [country('GS'), country('GB')], available_languages: [] } }),
};

for (const [name, html] of Object.entries(pages)) {
  test(`nothing scrolls sideways on a 320px phone: ${name}`, async () => {
    const page = await open(html, { device: { viewport: { width: 320, height: 640 }, hasTouch: true } });
    // Merchants choose the font, so test with a wide one
    await page.addStyleTag({ content: ':root { --font-body: Verdana, "DejaVu Sans", sans-serif !important; }' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  });
}
