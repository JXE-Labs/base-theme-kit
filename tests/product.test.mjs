import assert from 'node:assert/strict';
import { test } from 'node:test';
import { media, product, variant } from './fixtures.mjs';
import { open, phone, render } from './helpers.mjs';

const image = (id) => ({ featured_media: media(id), featured_image: media(id).preview_image });
const variants = [
  variant(1, ['Red', 'S'], image('main')),
  variant(2, ['Red', 'M'], { available: false }),
  variant(3, ['Blue', 'S'], image('back')),
];

export function productPage(item, settings) {
  const blocks = ['product-title', 'product-price', 'variant-picker', 'buy-buttons'];
  const blocks_html = blocks.map((name) => render(`blocks/${name}.liquid`, { product: item })).join('');
  return render('sections/main-product.liquid', { product: item, blocks_html, settings });
}

const pick = (page, value) => page.locator('label.variant-option__button-label', { hasText: new RegExp(`^\\s*${value}\\s*$`) }).click();
const submit = (page) => page.locator('[data-product-submit]');

test('picking options updates price, id, picture and button', async () => {
  const page = await open(productPage(product(variants)));
  await pick(page, 'Blue');
  assert.equal(await page.locator('[data-product-price]').innerText(), '$30.00');
  assert.equal(await page.locator('[data-variant-id-input]').inputValue(), '3');
  assert.match(await page.locator('[data-gallery-main] img').getAttribute('src'), /back/);
  assert.match(page.url(), /variant=3/);
  await pick(page, 'M');
  assert.equal(await submit(page).innerText(), 'Unavailable');
  await pick(page, 'Red');
  assert.equal(await submit(page).innerText(), 'Sold out');
  assert.ok(await submit(page).isDisabled());
});

test('above 250 variants each selection is fetched from Shopify', async () => {
  const big = (current) => {
    const item = product([current, ...variants], { variants_count: 2000 });
    const ids = { Red: 11, Blue: 12, S: 21, M: 22 };
    item.options_with_values = item.options_with_values.map((option) => ({
      ...option,
      values: ['Red', 'Blue', 'S', 'M']
        .filter((name) => option.values.includes(name))
        .map((name) => ({ id: ids[name], toString: () => name, valueOf: () => name })),
    }));
    for (const option of item.options_with_values) {
      option.selected_value = option.values.find((value) => current.options.includes(String(value)));
    }
    return productPage(item);
  };
  const page = await open(big(variants[0]), { path: '/', api: { '/products/shirt': () => big(variants[2]) } });
  await pick(page, 'Blue');
  await page.locator('[data-product-price]').getByText('$30.00').waitFor();
  assert.match(page.requests[0].url, /section_id=main&option_values=12%2C21/);
  assert.ok(await submit(page).isEnabled());
});

test('a video thumbnail plays in the gallery and an image replaces it', async () => {
  const item = product(undefined, { media: [media('main'), media('clip', 'video')] });
  const page = await open(productPage(item));
  const [first, clip] = await page.locator('[data-gallery-thumb]').all();
  await clip.click();
  assert.equal(await page.locator('[data-gallery-main] video').count(), 1);
  await first.click();
  assert.equal(await page.locator('[data-gallery-main] video').count(), 0);
  assert.ok(await page.locator('[data-gallery-main] img').isVisible());
});

test('the sticky add-to-cart bar never covers the end of the footer', async () => {
  const footer = render('sections/footer.liquid', { powered_by_link: 'Powered by Shopify' });
  const page = await open(`${productPage(product())}<div style="height:1000px"></div>${footer}`, { device: phone });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.locator('[data-sticky-atc]').waitFor();
  const bar = await page.locator('[data-sticky-atc]').boundingBox();
  const last = await page.getByText('Powered by Shopify').boundingBox();
  assert.ok(last.y + last.height <= bar.y, `footer ends at ${last.y + last.height}, bar starts at ${bar.y}`);
});

test('the sticky bar follows the latest scroll position when the browser reports several at once', async () => {
  const observer = `<script>window.IntersectionObserver = class {
    constructor(callback) { window.report = (...seen) => callback(seen.map((isIntersecting) => ({ isIntersecting }))); }
    observe() {}
  };</script>`;
  const page = await open(observer + productPage(product()), { device: phone });
  const bar = page.locator('[data-sticky-atc]');
  await page.evaluate(() => window.report(true, false));
  assert.ok(await bar.isVisible(), 'button scrolled away');
  await page.evaluate(() => window.report(false, true));
  assert.ok(await bar.isHidden(), 'button back on screen');
});
