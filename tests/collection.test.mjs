import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collection } from './fixtures.mjs';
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
