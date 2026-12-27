import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collection, product, variant } from './fixtures.mjs';
import { desktop, open, phone, render, tablet } from './helpers.mjs';

const collectionPage = (extra) => render('sections/main-collection.liquid', { collection: collection(extra) });

for (const [name, device] of Object.entries({ phone, tablet, desktop })) {
  test(`every filter panel opens fully on screen: ${name}`, async () => {
    const page = await open(collectionPage(), { device });
    for (const filter of await page.locator('details[data-dropdown]').all()) {
      await filter.locator('summary').click();
      const apply = filter.getByRole('button', { name: 'Apply' });
      await apply.click({ trial: true });
      const { left, right, label } = await filter.evaluate((node) => {
        const box = node.querySelector('summary + *').getBoundingClientRect();
        return { left: box.left, right: box.right, label: node.querySelector('summary').innerText };
      });
      assert.ok(left >= 0 && right <= device.viewport.width, `${label}: ${left} to ${right}`);
      await filter.locator('summary').click();
    }
  });
}

test('cards say "From" only when variant prices differ', async () => {
  const mixed = product([variant(1, ['S']), variant(5, ['M'])]);
  const page = await open([product(), mixed].map((item) => render('snippets/product-card.liquid', { product: item })).join(''));
  const [single, range] = await page.locator('article').allInnerTexts();
  assert.ok(single.includes('$10.00') && !single.includes('From'), single);
  assert.ok(range.includes('From $10.00'), range);
});

test('a store with 60 collections pages through them', async () => {
  const collections = Array.from({ length: 60 }, (_, i) => ({ title: `Collection ${i + 1}`, url: `/collections/${i + 1}` }));
  const page = await open(render('sections/main-list-collections.liquid', { collections }));
  assert.equal(await page.getByRole('link', { name: /^Collection/ }).count(), 24);
  assert.ok(await page.getByRole('link', { name: 'Next' }).isVisible());
});
