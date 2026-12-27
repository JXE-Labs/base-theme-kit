import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open, render } from './helpers.mjs';

const body = '<h2>How returns work</h2><p>Read the <a href="/x">full policy</a>.</p><p>Then post it.</p><ul><li>30 days</li></ul><ol><li>Pack</li></ol>';

async function checkFormatting(page) {
  const style = (selector) =>
    page.locator(selector).first().evaluate((node) => {
      const { fontSize, fontWeight, textDecorationLine, listStyleType, marginTop } = getComputedStyle(node);
      return { size: parseFloat(fontSize), weight: Number(fontWeight), line: textDecorationLine, list: listStyleType, gap: parseFloat(marginTop) };
    });
  const [heading, text, second, link, bullets, numbers] = await Promise.all(['h2', 'p', 'p + p', 'p a', 'ul', 'ol'].map((s) => style(`#content ${s}`)));
  assert.ok(heading.size > text.size && heading.weight >= 600, 'headings stand out');
  assert.ok(second.gap > 0, 'paragraphs are separated');
  assert.equal(link.line, 'underline');
  assert.equal(bullets.list, 'disc');
  assert.equal(numbers.list, 'decimal');
}

test('merchant content keeps headings, lists, links and paragraphs', async () => {
  const html = render('sections/main-page.liquid', { page: { title: 'Returns', content: body } });
  await checkFormatting(await open(`<div id="content">${html}</div>`));
});

test('content that an editor wrapped in a div is formatted the same', async () => {
  const html = render('sections/main-page.liquid', { page: { title: 'Returns', content: `<div>${body}</div>` } });
  await checkFormatting(await open(`<div id="content">${html}</div>`));
});

test('store policy pages, rendered by Shopify, are formatted too', async () => {
  const html = `<div class="shopify-policy__container"><div class="shopify-policy__title"><h1>Refund policy</h1></div><div id="content" class="shopify-policy__body"><div class="rte"><div>${body}</div></div></div></div>`;
  const page = await open(html);
  await checkFormatting(page);
  assert.ok(await page.locator('h1').evaluate((node) => parseFloat(getComputedStyle(node).fontSize) >= 24));
});

for (const block of ['callout', 'icon-text']) {
  test(`a link typed inside the ${block} text looks like a link`, async () => {
    const page = await open(render(`blocks/${block}.liquid`, { settings: { text: 'Free returns, <a href="/x">see how</a>' } }));
    assert.equal(await page.locator('a').evaluate((node) => getComputedStyle(node).textDecorationLine), 'underline');
  });
}
