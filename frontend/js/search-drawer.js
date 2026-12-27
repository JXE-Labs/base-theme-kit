import { el, thumbnailUrl } from './dom.js';
import { formatMoney } from './money.js';

/**
 * Predictive search drawer powered by Shopify's /search/suggest.json.
 * Falls back cleanly to standard /search?q=... submit without JS.
 */
export function initSearchDrawer(scope = document) {
  const drawer = scope.querySelector('#jxe-search-drawer');
  if (!drawer) return;

  const input = drawer.querySelector('[data-predictive-input]');
  const resultsEl = drawer.querySelector('[data-predictive-results]');
  if (!input || !resultsEl) return;

  const suggestUrl = drawer.dataset.suggestUrl || '/search/suggest.json';
  const searchUrl = drawer.dataset.searchUrl || '/search';
  const moneyFormat = drawer.dataset.moneyFormat || '{{amount}}';
  const labelProducts = drawer.dataset.labelProducts || 'Products';
  const labelCollections = drawer.dataset.labelCollections || 'Collections';
  const labelEmpty = drawer.dataset.labelEmpty || 'No matching products found.';
  const labelPriceFrom = drawer.dataset.labelPriceFrom || 'From [price]';
  const labelViewAll = drawer.dataset.labelViewAll || 'View all results';

  let timer;
  let controller;

  function renderResults(query, data) {
    const products = data?.resources?.results?.products || [];
    const collections = data?.resources?.results?.collections || [];
    const frag = document.createDocumentFragment();

    if (!products.length && !collections.length) {
      frag.append(el('p', 'py-8 text-center text-muted', labelEmpty));
      resultsEl.replaceChildren(frag);
      return;
    }

    if (collections.length) {
      frag.append(el('p', 'mb-2 text-xs font-semibold uppercase tracking-wide text-muted', labelCollections));
      const list = el('div', 'mb-5 flex flex-wrap gap-2');
      collections.forEach((col) => {
        const link = el('a', 'rounded-full border border-border px-3 py-1 text-xs font-medium text-ink no-underline hover:border-ink', col.title);
        link.href = col.url;
        list.append(link);
      });
      frag.append(list);
    }

    if (products.length) {
      frag.append(el('p', 'mb-2 text-xs font-semibold uppercase tracking-wide text-muted', labelProducts));
      const list = el('div', 'divide-y divide-border');
      products.forEach((prod) => {
        const row = el('a', 'flex items-center gap-3 py-2.5 text-inherit no-underline hover:bg-surface-subtle');
        row.href = prod.url;
        if (prod.image) {
          const img = el('img', 'jxe-media-frame jxe-media-img w-12 shrink-0 rounded-[var(--radius-card)] border border-border bg-surface-subtle brightness-[0.96]');
          img.src = thumbnailUrl(prod.image);
          img.alt = prod.title || '';
          img.loading = 'lazy';
          row.append(img);
        }
        const meta = el('div', 'min-w-0 flex-1');
        meta.append(el('p', 'truncate font-medium text-ink', prod.title));
        if (prod.price) {
          const price = formatMoney(Math.round(Number(prod.price) * 100), moneyFormat);
          const varies = Number(prod.price_max) > Number(prod.price_min);
          meta.append(el('p', 'text-xs text-muted', varies ? labelPriceFrom.replace('[price]', () => price) : price));
        }
        row.append(meta);
        list.append(row);
      });
      frag.append(list);
    }

    const viewAll = el('a', 'mt-4 inline-flex w-full items-center justify-center rounded-[var(--radius-button)] border border-ink px-4 py-2.5 text-sm font-medium text-ink no-underline hover:bg-primary hover:text-on-primary', labelViewAll);
    viewAll.href = `${searchUrl}?q=${encodeURIComponent(query)}`;
    frag.append(viewAll);

    resultsEl.replaceChildren(frag);
  }

  async function runSearch(query) {
    controller?.abort();
    controller = new AbortController();

    try {
      const url = `${suggestUrl}?q=${encodeURIComponent(query)}&resources[type]=product,collection&resources[limit]=6`;
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const data = await res.json();
      renderResults(query, data);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        resultsEl.replaceChildren();
      }
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    const query = input.value.trim();
    if (query.length < 2) {
      controller?.abort();
      resultsEl.replaceChildren();
      return;
    }
    timer = setTimeout(() => runSearch(query), 200);
  });
}
