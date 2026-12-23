import { formatMoney } from './money.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Native <dialog> slide-out Cart Drawer backed by Shopify's standard
 * /cart.js, /cart/add.js, and /cart/change.js endpoints (zero sections/).
 */
export function initCartDrawer() {
  const drawer = document.querySelector('#jxe-cart-drawer');
  if (!drawer) return null;

  const cartJsonUrl = drawer.dataset.cartJsonUrl || '/cart.js';
  const cartAddUrl = drawer.dataset.cartAddUrl || '/cart/add.js';
  const cartChangeUrl = drawer.dataset.cartChangeUrl || '/cart/change.js';
  const cartUpdateUrl = drawer.dataset.cartUpdateUrl || '/cart/update.js';
  const shippingThreshold = Number(drawer.dataset.shippingThreshold) || 0;
  const giftThreshold = Number(drawer.dataset.giftThreshold) || 0;
  const moneyFormat = drawer.dataset.moneyFormat || '₹{{amount}}';

  const itemsEl = drawer.querySelector('[data-cart-items]');
  const emptyEl = drawer.querySelector('[data-cart-empty]');
  const footerEl = drawer.querySelector('[data-cart-footer]');
  const subtotalEl = drawer.querySelector('[data-cart-subtotal]');
  const discountsEl = drawer.querySelector('[data-cart-discounts]');
  const noteEl = drawer.querySelector('[data-cart-note]');
  const drawerCountEl = drawer.querySelector('[data-cart-drawer-count]');
  const errorEl = drawer.querySelector('[data-cart-error]');
  const progressTextEl = drawer.querySelector('[data-cart-progress-text]');
  const progressBarEl = drawer.querySelector('[data-cart-progress-bar]');
  const progressWrapEl = drawer.querySelector('[data-cart-progress]');

  const msgShippingRemaining = drawer.dataset.msgShippingRemaining || 'Add __AMOUNT__ more for free shipping';
  const msgShippingUnlocked = drawer.dataset.msgShippingUnlocked || 'Free shipping unlocked';
  const msgGiftRemaining = drawer.dataset.msgGiftRemaining || 'Add __AMOUNT__ more for a free mini';
  const msgGiftUnlocked = drawer.dataset.msgGiftUnlocked || 'Free shipping and free mini unlocked';
  const msgRemove = drawer.dataset.msgRemove || 'Remove';
  const msgDecrease = drawer.dataset.msgDecrease || 'Decrease quantity';
  const msgIncrease = drawer.dataset.msgIncrease || 'Increase quantity';
  const msgError = drawer.dataset.msgError || 'Could not update cart. Please try again.';

  let busy = false;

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

  function updateProgress(totalPriceCents) {
    if (!progressWrapEl || !progressTextEl || !progressBarEl) return;

    const totalRupees = totalPriceCents / 100;
    const hasShipping = shippingThreshold > 0;
    const hasGift = giftThreshold > 0 && giftThreshold > shippingThreshold;

    if (!hasShipping && !hasGift) {
      progressWrapEl.hidden = true;
      return;
    }

    progressWrapEl.hidden = false;
    const maxTarget = hasGift ? giftThreshold : shippingThreshold;
    const pct = Math.min(100, Math.max(0, (totalRupees / maxTarget) * 100));
    progressBarEl.style.width = `${pct}%`;

    if (hasShipping && totalRupees < shippingThreshold) {
      const rem = formatMoney(Math.ceil((shippingThreshold - totalRupees) * 100), moneyFormat);
      progressTextEl.textContent = msgShippingRemaining.replace('__AMOUNT__', rem);
    } else if (hasGift && totalRupees < giftThreshold) {
      const rem = formatMoney(Math.ceil((giftThreshold - totalRupees) * 100), moneyFormat);
      progressTextEl.textContent = msgGiftRemaining.replace('__AMOUNT__', rem);
    } else if (hasGift) {
      progressTextEl.textContent = msgGiftUnlocked;
    } else {
      progressTextEl.textContent = msgShippingUnlocked;
    }
  }

  function buildLineItem(item) {
    const row = el('div', 'flex gap-3 border-b border-border py-3');

    if (item.image) {
      const link = el('a', 'block h-20 w-16 shrink-0 overflow-hidden rounded-[var(--radius-card)] bg-surface-subtle');
      link.href = item.url;
      const img = el('img', 'h-full w-full object-contain p-1 mix-blend-multiply');
      img.src = item.image;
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

    const price = el('span', 'shrink-0 text-sm font-medium tabular-nums', formatMoney(item.final_line_price, moneyFormat));
    top.append(titles, price);

    const controls = el('div', 'flex items-center justify-between');
    const qtyGroup = el('div', 'inline-flex items-center rounded-[var(--radius-input)] border border-border');

    const decBtn = el('button', 'h-10 w-10 cursor-pointer text-base leading-none hover:bg-surface-hover disabled:opacity-40', '−');
    decBtn.type = 'button';
    decBtn.setAttribute('aria-label', msgDecrease);
    decBtn.addEventListener('click', () => changeQuantity(item.key, item.quantity - 1));

    const qtyLabel = el('span', 'min-w-8 text-center text-sm tabular-nums', String(item.quantity));

    const incBtn = el('button', 'h-10 w-10 cursor-pointer text-base leading-none hover:bg-surface-hover disabled:opacity-40', '+');
    incBtn.type = 'button';
    incBtn.setAttribute('aria-label', msgIncrease);
    incBtn.addEventListener('click', () => changeQuantity(item.key, item.quantity + 1));

    qtyGroup.append(decBtn, qtyLabel, incBtn);

    const removeBtn = el('button', 'min-h-10 cursor-pointer px-2 text-xs text-muted underline hover:text-ink disabled:opacity-40', msgRemove);
    removeBtn.type = 'button';
    removeBtn.addEventListener('click', () => changeQuantity(item.key, 0));

    controls.append(qtyGroup, removeBtn);
    body.append(top, controls);
    row.append(body);
    return row;
  }

  function render(cart) {
    updateHeaderBadges(cart.item_count);
    updateProgress(cart.total_price);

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

  async function refresh() {
    setError('');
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
    }
  }

  async function changeQuantity(key, quantity) {
    if (busy) return;
    setBusy(true);
    setError('');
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
    }
  }

  async function addItem(formData) {
    setError('');
    const res = await fetch(cartAddUrl, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.description || data?.message || msgError);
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

  function close() {
    if (drawer.open) {
      drawer.close();
    }
  }

  // Trigger links (fallback to /cart without JS)
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-cart-drawer-trigger]');
    if (!trigger) return;
    event.preventDefault();
    refresh();
    open();
  });

  drawer.querySelectorAll('[data-cart-close]').forEach((btn) => {
    btn.addEventListener('click', close);
  });

  // Backdrop click closes dialog
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer) close();
  });

  // Debounced order note save via /cart/update.js
  if (noteEl) {
    let noteTimer;
    noteEl.addEventListener('input', () => {
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        fetch(cartUpdateUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ note: noteEl.value }),
        }).catch(() => {});
      }, 400);
    });
  }

  return { open, close, refresh, addItem };
}
