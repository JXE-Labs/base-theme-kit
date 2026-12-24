import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMoney } from './money.js';

test('formatMoney matches Shopify money formats', () => {
  const cases = [
    [129900, '${{amount}}', '$1,299.00'],
    [129900, '€{{amount_with_comma_separator}}', '€1.299,00'],
    [129950, '¥{{amount_no_decimals}}', '¥1,300'],
    [123456789, '{{ amount_with_apostrophe_separator }} CHF', "1'234'567.89 CHF"],
    [1999, '<span class="money">Rs. {{amount}}</span>', 'Rs. 19.99'],
    [-500, '${{amount}}', '-$5.00'],
    [0, '${{amount}}', '$0.00'],
    [null, '${{amount}}', '$0.00'],
  ];
  for (const [cents, format, expected] of cases) assert.equal(formatMoney(cents, format), expected);
});
