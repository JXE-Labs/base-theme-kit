/**
 * Shared money formatter driven by Shopify's `shop.money_format`
 * so JS prices always match Liquid's `| money` output.
 */
export function formatMoney(cents, moneyFormat = '₹{{amount}}') {
  const value = (Number(cents) || 0) / 100;
  const hasNoDecimals = moneyFormat.includes('no_decimals');
  const formatted = value.toLocaleString('en-IN', {
    minimumFractionDigits: hasNoDecimals || value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: hasNoDecimals ? 0 : 2,
  });

  if (moneyFormat.includes('{{amount')) {
    return moneyFormat
      .replace(/\{\{\s*amount_no_decimals_with_comma_separator\s*\}\}/g, formatted)
      .replace(/\{\{\s*amount_with_comma_separator\s*\}\}/g, formatted)
      .replace(/\{\{\s*amount_no_decimals\s*\}\}/g, formatted)
      .replace(/\{\{\s*amount\s*\}\}/g, formatted);
  }

  return `${moneyFormat}${formatted}`;
}
