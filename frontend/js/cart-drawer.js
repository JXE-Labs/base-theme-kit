import { el, thumbnailUrl } from './dom.js';
import { formatMoney } from './money.js';

/**
 * Native <dialog> slide-out Cart Drawer backed by Shopify's standard
 * /cart.js, /cart/add.js, /cart/change.js, and /cart/update.js endpoints.
 */
export function initCartDrawer(scope = document) {
  const drawer = scope.querySelector('#jxe-cart-drawer');
  if (!drawer) return null;

  const cartJsonUrl = drawer.dataset.cartJsonUrl || '/cart.js';
  const cartAddUrl = drawer.dataset.cartAddUrl || '/cart/add.js';
  const cartChangeUrl = drawer.dataset.cartChangeUrl || '/cart/change.js';
  const cartUpdateUrl = drawer.dataset.cartUpdateUrl || '/cart/update.js';
  const moneyFormat = drawer.dataset.moneyFormat || '{{amount}}';

  const itemsEl = drawer.querySelector('[data-cart-items]');
  const emptyEl = drawer.querySelector('[data-cart-empty]');
  const footerEl = drawer.querySelector('[data-cart-footer]');
  const subtotalEl = drawer.querySelector('[data-cart-subtotal]');
  const discountsEl = drawer.querySelector('[data-cart-discounts]');
  const noteEl = drawer.querySelector('[data-cart-note]');
  const drawerCountEl = drawer.querySelector('[data-cart-drawer-count]');
  const errorEl = drawer.querySelector('[data-cart-error]');

  const msgRemove = drawer.dataset.msgRemove || 'Remove';
  const msgDecrease = drawer.dataset.msgDecrease || 'Decrease quantity';
  const msgIncrease = drawer.dataset.msgIncrease || 'Increase quantity';
  const msgError = drawer.dataset.msgError || 'Could not update cart. Please try again.';

  // Cart page rows post `updates[]` by position, so it must reload instead of drifting behind the drawer
  const onCartPage = window.location.pathname === cartJsonUrl.replace(/\.js$/, '');

  let busy = false;
  let noteTimer;
  let noteSave = Promise.resolve();

  function setError(message) {
    if (!errorEl) return;
    errorEl.textContent = message || '';
    errorEl.hidden = !message;
  }

  function updateHeaderBadges(itemCount) {
    document.querySelectorAll('[data-cart-count]').forEach((badge) => {
      badge.textContent = itemCount > 0 ? String(itemCount) : '';
      badge.hidden = itemCount <= 0;
    });
    if (drawerCountEl) {
      drawerCountEl.textContent = String(itemCount);
    }
  }

  function buildLineItem(item, index) {
    const row = el('div', 'flex gap-3 border-b border-border py-3');

    if (item.image) {
      const link = el('a', 'jxe-media-frame block w-16 shrink-0 self-start overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface-subtle');
      link.href = item.url;
      const img = el('img', 'jxe-media-img h-full w-full brightness-[0.96]');
      img.src = thumbnailUrl(item.image);
      img.alt = item.product_title || '';
      img.loading = 'lazy';
      img.width = 64;
      img.height = 80;
      link.append(img);
      row.append(link);
    }

    const body = el('div', 'flex min-w-0 flex-1 flex-col justify-between gap-2');
    const top = el('div', 'flex items-start justify-between gap-2');
    const titles = el('div', 'min-w-0');

    const titleLink = el('a', 'block truncate text-sm font-medium text-ink hover:underline', item.product_title);
    titleLink.href = item.url;
    titles.append(titleLink);

    if (item.variant_title && item.variant_title !== 'Default Title') {
      titles.append(el('p', 'truncate text-xs text-muted', item.variant_title));
    }

    // Shopify hides `_` keys by convention; uploads show the file name only
    Object.entries(item.properties || {}).forEach(([key, value]) => {
      if (!value || key.startsWith('_')) return;
      const text = String(value).includes('/uploads/') ? value.split('/').pop() : value;
      titles.append(el('p', 'break-words text-xs text-muted', `${key}: ${text}`));
    });

    const planName = item.selling_plan_allocation?.selling_plan?.name;
    if (planName) titles.append(el('p', 'text-xs text-muted', planName));

    (item.line_level_discount_allocations || []).forEach(({ amount, discount_application: discount }) => {
      titles.append(el('p', 'text-xs text-success', `${discount.title}: −${formatMoney(amount, moneyFormat)}`));
    });

    const price = el('span', 'shrink-0 text-right text-sm font-medium tabular-nums');
    if (item.original_line_price > item.final_line_price) {
      price.append(el('s', 'mr-1 font-normal text-muted', formatMoney(item.original_line_price, moneyFormat)));
    }
    price.append(formatMoney(item.final_line_price, moneyFormat));
    top.append(titles, price);

    const controls = el('div', 'flex items-center justify-between');
    const qtyGroup = el('div', 'inline-flex items-center rounded-[var(--radius-input)] border border-border');

    const decBtn = el('button', 'h-10 w-10 cursor-pointer text-base leading-none hover:bg-surface-hover disabled:opacity-40', '−');
    decBtn.type = 'button';
    decBtn.setAttribute('aria-label', msgDecrease);
    decBtn.addEventListener('click', () => changeQuantity(item.key, item.quantity - 1, index, 'decrease'));
    decBtn.dataset.cartAction = 'decrease';

    const qtyLabel = el('span', 'min-w-8 text-center text-sm tabular-nums', String(item.quantity));

    const incBtn = el('button', 'h-10 w-10 cursor-pointer text-base leading-none hover:bg-surface-hover disabled:opacity-40', '+');
    incBtn.type = 'button';
    incBtn.setAttribute('aria-label', msgIncrease);
    incBtn.addEventListener('click', () => changeQuantity(item.key, item.quantity + 1, index, 'increase'));
    incBtn.dataset.cartAction = 'increase';

    qtyGroup.append(decBtn, qtyLabel, incBtn);

    const removeBtn = el('button', 'min-h-10 cursor-pointer px-2 text-xs text-muted underline hover:text-ink disabled:opacity-40', msgRemove);
    removeBtn.type = 'button';
    removeBtn.addEventListener('click', () => changeQuantity(item.key, 0, index, 'remove'));
    removeBtn.dataset.cartAction = 'remove';

    controls.append(qtyGroup, removeBtn);
    body.append(top, controls);
    row.append(body);
    return row;
  }

  function render(cart) {
    updateHeaderBadges(cart.item_count);

    if (subtotalEl) {
      subtotalEl.textContent = formatMoney(cart.total_price, moneyFormat);
    }

    if (noteEl && document.activeElement !== noteEl) {
      noteEl.value = cart.note || '';
    }

    if (discountsEl) {
      const apps = cart.cart_level_discount_applications || [];
      const rows = apps.map((app) => {
        const line = el('div', 'flex items-center justify-between gap-2');
        line.append(
          el('span', 'truncate', app.title || 'Discount'),
          el('span', 'shrink-0 tabular-nums', `−${formatMoney(app.total_allocated_amount, moneyFormat)}`),
        );
        return line;
      });
      discountsEl.replaceChildren(...rows);
      discountsEl.hidden = rows.length === 0;
    }

    const isEmpty = !cart.items || cart.items.length === 0;
    if (emptyEl) emptyEl.hidden = !isEmpty;
    if (footerEl) footerEl.hidden = isEmpty;

    if (itemsEl) {
      itemsEl.hidden = isEmpty;
      itemsEl.replaceChildren(...(cart.items || []).map(buildLineItem));
    }
  }

  function setBusy(state) {
    busy = state;
    drawer.querySelectorAll('button').forEach((btn) => {
      if (!btn.hasAttribute('data-cart-close')) {
        btn.disabled = state;
      }
    });
  }

  function saveNote() {
    clearTimeout(noteTimer);
    noteTimer = undefined;
    noteSave = fetch(cartUpdateUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ note: noteEl.value }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Note save failed');
      })
      .catch(() => setError(msgError));
  }

  // Cart responses overwrite the textarea, so a typed note must reach Shopify first
  function flushNote() {
    if (noteTimer) saveNote();
    return noteSave;
  }

  async function refresh() {
    setBusy(true);
    setError('');
    await flushNote();
    try {
      const res = await fetch(cartJsonUrl, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Cart fetch failed');
      const cart = await res.json();
      render(cart);
      return cart;
    } catch {
      setError(msgError);
      return null;
    } finally {
      setBusy(false);
    }
  }

  // Rows are rebuilt on every change, so keyboard focus moves to the matching new button
  function restoreFocus(index, action) {
    const target = itemsEl?.children[index]?.querySelector(`[data-cart-action="${action}"]`);
    (target || drawer.querySelector('[data-cart-close]'))?.focus();
  }

  async function changeQuantity(key, quantity, index, action) {
    if (busy) return;
    setBusy(true);
    setError('');
    await flushNote();
    try {
      const res = await fetch(cartChangeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ id: key, quantity: Math.max(0, quantity) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.description || data?.message || msgError);
        return;
      }
      render(data);
    } catch {
      setError(msgError);
    } finally {
      setBusy(false);
      restoreFocus(index, action);
    }
  }

  async function addItem(formData) {
    setError('');
    let res;
    let data;
    try {
      res = await fetch(cartAddUrl, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: formData,
      });
      data = await res.json();
    } catch {
      // Offline, or an HTML page such as a bot check instead of JSON
      throw new Error(msgError);
    }
    if (!res.ok) {
      throw new Error(data?.description || data?.message || msgError);
    }
    if (onCartPage) {
      window.location.reload();
      return data;
    }
    await refresh();
    open();
    return data;
  }

  function open() {
    if (!drawer.open) {
      drawer.showModal();
    }
  }

  async function showError(message) {
    open();
    await refresh();
    setError(message);
  }

  function close() {
    if (drawer.open) {
      drawer.close();
    }
  }

  drawer.querySelectorAll('[data-cart-close]').forEach((btn) => {
    btn.addEventListener('click', close);
  });

  // Debounced order note save via /cart/update.js
  noteEl?.addEventListener('input', () => {
    clearTimeout(noteTimer);
    noteTimer = setTimeout(saveNote, 400);
  });

  return { open, refresh, addItem, showError, onCartPage };
}
