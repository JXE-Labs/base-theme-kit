/**
 * Shared money formatter implementing Shopify's standard `shop.money_format`
 * placeholders so JS prices match Liquid's `| money` output without locale lock-in.
 * Expects integer cents; strips HTML tags so callers stay XSS-safe with textContent.
 */
const PLACEHOLDER_RE = /\{\{\s*(\w+)\s*\}\}/g;

function formatWithDelimiters(absCents, precision = 2, thousands = ',', decimal = '.') {
  const rounded = precision === 0 ? Math.round(absCents / 100) * 100 : Math.round(absCents);
  const [dollars, frac = ''] = (rounded / 100).toFixed(precision).split('.');
  const grouped = dollars.replace(/(\d)(?=(\d{3})+(?!\d))/g, `$1${thousands}`);
  return {
    text: precision > 0 ? `${grouped}${decimal}${frac}` : grouped,
    isZero: rounded === 0,
  };
}

function formatByToken(token, absCents) {
  switch (token) {
    case 'amount':
      return formatWithDelimiters(absCents, 2, ',', '.');
    case 'amount_no_decimals':
      return formatWithDelimiters(absCents, 0, ',', '.');
    case 'amount_with_comma_separator':
      return formatWithDelimiters(absCents, 2, '.', ',');
    case 'amount_no_decimals_with_comma_separator':
      return formatWithDelimiters(absCents, 0, '.', ',');
    case 'amount_with_apostrophe_separator':
      return formatWithDelimiters(absCents, 2, "'", '.');
    case 'amount_no_decimals_with_space_separator':
      return formatWithDelimiters(absCents, 0, ' ', ',');
    case 'amount_with_space_separator':
      return formatWithDelimiters(absCents, 2, ' ', ',');
    case 'amount_with_period_and_space_separator':
      return formatWithDelimiters(absCents, 2, ' ', '.');
    default:
      return formatWithDelimiters(absCents, 2, ',', '.');
  }
}

export function formatMoney(cents, moneyFormat = '{{amount}}') {
  const fmt = (typeof moneyFormat === 'string' ? moneyFormat : '{{amount}}').replace(/<[^>]*>/g, '');
  const num = Number(cents);
  const absCents = Number.isFinite(num) ? Math.abs(num) : 0;

  let isNeg = Number.isFinite(num) && num < 0;
  let allZero = true;
  let matched = false;

  const rendered = fmt.replace(PLACEHOLDER_RE, (_, token) => {
    matched = true;
    const { text, isZero } = formatByToken(token, absCents);
    if (!isZero) allZero = false;
    return text;
  });

  if (!matched) return fmt;
  return isNeg && !allZero ? `-${rendered}` : rendered;
}
