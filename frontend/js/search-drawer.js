import { formatMoney } from './money.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Predictive search drawer powered by Shopify's /search/suggest.json.
 * Falls back cleanly to standard /search?q=... submit without JS.
 */
export function initSearchDrawer() {
  const drawer = document.querySelector('#jxe-search-drawer');
  if (!drawer) return;

  const input = drawer.querySelector('[data-predictive-input]');
  const resultsEl = drawer.querySelector('[data-predictive-results]');
  if (!input || !resultsEl) return;

  const suggestUrl = drawer.dataset.suggestUrl || '/search/suggest.json';
  const searchUrl = drawer.dataset.searchUrl || '/search';
  const moneyFormat = drawer.dataset.moneyFormat || '₹{{amount}}';
  const labelProducts = drawer.dataset.labelProducts || 'Products';
  const labelCollections = drawer.dataset.labelCollections || 'Collections';
  const labelEmpty = drawer.dataset.labelEmpty || 'No matching products found.';
  const labelViewAll = drawer.dataset.labelViewAll || 'View all results';

  let timer;
  let controller;

  function renderResults(query, data) {
    const products = data?.resources?.results?.products || [];
    const collections = data?.resources?.results?.collections || [];
    const frag = document.createDocumentFragment();

    if (!products.length && !collections.length) {
      frag.append(el('p', 'py-8 text-center text-neutral-500', labelEmpty));
      resultsEl.replaceChildren(frag);
      return;
    }

    if (collections.length) {
      frag.append(el('p', 'mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500', labelCollections));
      const list = el('div', 'mb-5 flex flex-wrap gap-2');
      collections.forEach((col) => {
        const link = el('a', 'rounded-full border border-border px-3 py-1 text-xs font-medium text-neutral-800 no-underline hover:border-neutral-900', col.title);
        link.href = col.url;
        list.append(link);
      });
      frag.append(list);
    }

    if (products.length) {
      frag.append(el('p', 'mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500', labelProducts));
      const list = el('div', 'divide-y divide-neutral-200');
      products.forEach((prod) => {
        const row = el('a', 'flex items-center gap-3 py-2.5 text-inherit no-underline hover:bg-surface-subtle');
        row.href = prod.url;
        if (prod.image) {
          const img = el('img', 'h-14 w-12 shrink-0 rounded bg-surface-subtle object-contain p-1 mix-blend-multiply');
          img.src = prod.image;
          img.alt = prod.title || '';
          img.loading = 'lazy';
          row.append(img);
        }
        const meta = el('div', 'min-w-0 flex-1');
        meta.append(el('p', 'truncate font-medium text-neutral-900', prod.title));
        if (prod.price) {
          const cents = Math.round(Number(prod.price) * 100);
          meta.append(el('p', 'text-xs text-neutral-600', formatMoney(cents, moneyFormat)));
        }
        row.append(meta);
        list.append(row);
      });
      frag.append(list);
    }

    const viewAll = el('a', 'mt-4 inline-flex w-full items-center justify-center rounded border border-neutral-900 px-4 py-2.5 text-sm font-medium text-neutral-900 no-underline hover:bg-neutral-900 hover:text-white', labelViewAll);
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

  // Focus input cleanly whenever search drawer opens
  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-dialog-open="jxe-search-drawer"]');
    if (opener) {
      setTimeout(() => input.focus(), 60);
    }
  });
}
