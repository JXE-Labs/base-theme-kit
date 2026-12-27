import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collection, product } from './fixtures.mjs';
import { open, render } from './helpers.mjs';

const picture = { src: '/img/hero.jpg', width: 2000, height: 1500 };
const attributes = async (html, selector = 'img') =>
  (await open(html)).locator(selector).evaluateAll((nodes) =>
    nodes.map((node) => ({ loading: node.loading, priority: node.fetchPriority, sizes: node.getAttribute('sizes') })),
  );

test('the main picture at the top of a page loads first', async () => {
  const tops = {
    hero: await attributes(render('sections/hero.liquid', { settings: { image: picture } })),
    product: await attributes(render('sections/main-product.liquid', { product: product() }), '[data-gallery-main] img'),
    article: await attributes(render('sections/main-article.liquid', { blog: {}, article: { image: picture } })),
  };
  for (const [name, [image]] of Object.entries(tops)) {
    assert.deepEqual([image.loading, image.priority], ['eager', 'high'], name);
  }
});

test('a hero further down the page loads lazily', async () => {
  const [image] = await attributes(render('sections/hero.liquid', { index: 5, settings: { image: picture } }));
  assert.deepEqual([image.loading, image.priority], ['lazy', 'auto']);
});

test('only the first row of collection cards loads eagerly', async () => {
  const images = await attributes(render('sections/main-collection.liquid', { collection: collection() }));
  assert.deepEqual(images.map((image) => image.loading), [...Array(4).fill('eager'), ...Array(4).fill('lazy')]);
});

test('large pictures tell the browser how wide they are shown', async () => {
  const col = { title: 'Shirts', url: '/c', featured_image: picture };
  const html = {
    hero: render('sections/hero.liquid', { settings: { image: picture } }),
    media: render('sections/media-with-content.liquid', { settings: { image: picture } }),
    article: render('sections/main-article.liquid', { blog: {}, article: { image: picture } }),
    blog: render('sections/main-blog.liquid', { blog: { articles: [{ title: 'A', url: '/a', image: picture }] } }),
    collections: render('sections/main-list-collections.liquid', { collections: [col] }),
    'collection list': render('sections/collection-list.liquid', { collections: [col] }),
    'collection blocks': render('sections/collection-list.liquid', { blocks: [{ settings: { collection: col } }] }),
  };
  for (const [name, section] of Object.entries(html)) {
    const [image] = await attributes(section);
    assert.match(image.sizes ?? '', /vw/, name);
  }
});

test('product photos keep their real colours', async () => {
  const page = await open(render('sections/main-product.liquid', { product: product() }) + render('snippets/product-card.liquid', { product: product() }));
  const altered = await page.locator('img').evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).filter));
  assert.deepEqual(new Set(altered), new Set(['none']));
});
