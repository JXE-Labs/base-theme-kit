import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open, render } from './helpers.mjs';

const image = (name) => ({ src: `//cdn.test/img/${name}.png`, width: 1200, height: 630, alt: '' });
const brand = { logo: image('brand-logo'), square_logo: image('brand-square'), cover_image: image('brand-cover'), short_description: 'Made well, made once.', metafields: {} };
const shop = (extra) => ({ name: 'Test shop', policies: [], enabled_payment_types: [], brand, ...extra });
const head = (context) => render('snippets/meta-tags.liquid', { page_title: 'Home', canonical_url: 'https://shop.test/', shop: shop(), ...context });

test('the header shows the Brand logo until the theme has its own', async () => {
  const src = async (settings, shopData = shop()) => {
    const page = await open(render('sections/header.liquid', { settings, shop: shopData }));
    return page.locator('header h2 img').evaluateAll((all) => all.map((img) => new URL(img.src).pathname));
  };
  assert.deepEqual(await src({}), ['/img/brand-logo.png']);
  assert.deepEqual(await src({ logo: image('theme-logo') }), ['/img/theme-logo.png']);
  assert.deepEqual(await src({}, shop({ brand: null })), [], 'shop name as text');
});

test('a wide logo is large enough to read before anyone sets its width', async () => {
  const page = await open(render('sections/header.liquid', { shop: shop() }));
  assert.equal((await page.locator('header h2 span').boundingBox()).width, 160);
});

test('the favicon comes from the Brand square logo until the theme has its own', () => {
  const icon = (html) => html.match(/<link rel="icon"[^>]*href="([^"?]+)/)?.[1];
  assert.equal(icon(head()), '//cdn.test/img/brand-square.png');
  assert.equal(icon(head({ theme: { favicon: image('theme-icon') } })), '//cdn.test/img/theme-icon.png');
  assert.equal(icon(head({ shop: shop({ brand: null }) })), undefined);
});

test('shared links use the page picture, then the theme setting, then the Brand cover', () => {
  const shared = (context) => head(context).match(/property="og:image:secure_url" content="([^"?]+)/)?.[1];
  const theme = { social_share_image: image('theme-share') };
  assert.equal(shared(), 'https://cdn.test/img/brand-cover.png');
  assert.equal(shared({ theme }), 'https://cdn.test/img/theme-share.png');
  assert.equal(shared({ theme, page_image: image('product') }), 'https://cdn.test/img/product.png');
  assert.equal(shared({ shop: shop({ brand: null }) }), undefined);
});

test('the Brand description shows in the footer and in shared links without their own', async () => {
  const about = async (data) => (await open(render('sections/footer.liquid', { shop: data }))).locator('footer').innerText();
  assert.match(await about(shop({ description: 'Store description' })), /Made well, made once\./);
  assert.match(await about(shop({ brand: null, description: 'Store description' })), /Store description/);
  const shared = (context) => head(context).match(/property="og:description" content="([^"]*)/)[1];
  assert.equal(shared(), 'Made well, made once.');
  assert.equal(shared({ page_description: 'This page' }), 'This page');
});
