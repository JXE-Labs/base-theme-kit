import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open, render } from './helpers.mjs';

const country = (iso_code, name, code, symbol) => ({ iso_code, name, currency: { iso_code: code, symbol } });
const countries = [country('IN', 'India', 'INR', '₹'), country('DE', 'Germany', 'EUR', '€')];
const languages = [{ iso_code: 'en', endonym_name: 'English' }, { iso_code: 'de', endonym_name: 'Deutsch' }];
const footer = (available_countries, available_languages) =>
  render('sections/footer.liquid', {
    localization: { available_countries, available_languages, country: countries[0], language: languages[0] },
  });

test('shoppers can switch country and language', async () => {
  for (const [label, value, field] of [['Country', 'DE', 'country_code'], ['Language', 'de', 'locale_code']]) {
    const page = await open(footer(countries, languages), { api: { '/form/localization': 'ok' } });
    await page.getByRole('combobox', { name: label }).selectOption(value);
    await page.getByRole('button', { name: `Update ${label.toLowerCase()}` }).click();
    await page.getByText('ok').waitFor();
    assert.equal(page.requests[0].body, `${field}=${value}`);
  }
});

test('the current country and language are preselected', async () => {
  const page = await open(footer([...countries].reverse(), [...languages].reverse()));
  assert.equal(await page.getByRole('combobox', { name: 'Country' }).inputValue(), 'IN');
  assert.equal(await page.getByRole('combobox', { name: 'Language' }).inputValue(), 'en');
});

test('a store with one market and one language shows no selectors', async () => {
  const page = await open(footer(countries.slice(0, 1), languages.slice(0, 1)));
  assert.equal(await page.getByRole('combobox').count(), 0);
});
