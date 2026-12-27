import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cart, collection, line, links, product } from './fixtures.mjs';
import { open, phone, render } from './helpers.mjs';

const pages = {
  product: render('blocks/buy-buttons.liquid', { product: product() }),
  collection: render('sections/main-collection.liquid', { collection: collection() }),
  cart: render('sections/main-cart.liquid', { cart: cart(line('a')) }),
  footer: render('sections/footer.liquid', { settings: { menu: links('Shop') } }),
  header: render('sections/header.liquid', { settings: { menu: links('Shop') } }),
  search: render('sections/main-search.liquid', { search: { performed: false } }),
  contact: render('blocks/contact-form.liquid'),
  password: render('sections/main-password.liquid'),
  article: render('sections/main-article.liquid', { blog: { 'comments_enabled?': true }, article: { comments: [] } }),
};

const look = (node) => {
  const { outlineStyle, outlineColor, borderColor, boxShadow } = getComputedStyle(node);
  const around = node.closest('label') ? getComputedStyle(node.closest('label')).outlineStyle : '';
  return [outlineStyle, outlineStyle === 'none' ? '' : outlineColor, borderColor, boxShadow, around].join('|');
};

for (const [name, html] of Object.entries(pages)) {
  test(`every control shows when it has keyboard focus: ${name}`, async () => {
    const page = await open(html);
    await page.addStyleTag({ content: '*{transition:none!important}' });
    const unseen = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement === document.body)) break;
      const control = await page.evaluateHandle(() => document.activeElement);
      const focused = await control.evaluate(look);
      await control.evaluate((node) => node.blur());
      const resting = await control.evaluate(look);
      if (focused === resting) unseen.push(await control.evaluate((node) => node.outerHTML.slice(0, 120)));
      await control.evaluate((node) => node.focus());
    }
    assert.deepEqual(unseen, []);
  });

  test(`text fields are 16px on phones, so iOS does not zoom in: ${name}`, async () => {
    const page = await open(html, { device: phone });
    const small = await page
      .locator('input:not([type=hidden], [type=checkbox], [type=radio]), select, textarea')
      .evaluateAll((nodes) => nodes.filter((node) => parseFloat(getComputedStyle(node).fontSize) < 16).map((node) => node.outerHTML.slice(0, 100)));
    assert.deepEqual(small, []);
  });
}
