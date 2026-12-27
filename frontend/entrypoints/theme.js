import { initCartDrawer } from '../js/cart-drawer.js';
import { initVariantPickers } from '../js/variant-picker.js';
import { initStickyAtc } from '../js/sticky-atc.js';
import { initSearchDrawer } from '../js/search-drawer.js';
import { initProductGallery } from '../js/product-gallery.js';
import { initRecommendations } from '../js/recommendations.js';

let cartDrawer = null;

function initSections(scope) {
  cartDrawer = initCartDrawer(scope) || cartDrawer;
  initVariantPickers(scope);
  initStickyAtc(scope);
  initSearchDrawer(scope);
  initProductGallery(scope);
  initRecommendations(scope);
}

initSections(document);

// Theme Editor replaces a section's HTML on every setting change
document.addEventListener('shopify:section:load', (event) => initSections(event.target));

// Cart links (fallback to /cart without JS)
document.addEventListener('click', (event) => {
  if (!event.target.closest('[data-cart-drawer-trigger]')) return;
  if (!cartDrawer || cartDrawer.onCartPage) return;
  event.preventDefault();
  cartDrawer.refresh();
  cartDrawer.open();
});

// Generic native <dialog> triggers (mobile nav, search drawer)
document.addEventListener('click', (event) => {
  const opener = event.target.closest('[data-dialog-open]');
  if (opener) {
    const dialog = document.getElementById(opener.dataset.dialogOpen);
    if (dialog) {
      event.preventDefault();
      if (!dialog.open) dialog.showModal();
    }
    return;
  }

  const closer = event.target.closest('[data-dialog-close]');
  if (closer) {
    const dialog = document.getElementById(closer.dataset.dialogClose);
    if (dialog?.open) dialog.close();
  }
});

// Close dialogs on backdrop click
document.addEventListener('click', (event) => {
  if (event.target.matches('dialog.jxe-drawer')) event.target.close();
});

// Quantity stepper buttons
document.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-qty-step]');
  if (!btn) return;
  const wrap = btn.closest('[data-qty-stepper]');
  const input = wrap?.querySelector('input[name="quantity"]');
  if (!input) return;
  const next = Math.max(1, (Number(input.value) || 1) + Number(btn.dataset.qtyStep));
  input.value = String(next);
});

// Dropdown panels start at their button, so pull one back when it would leave the screen
document.addEventListener(
  'toggle',
  ({ target }) => {
    if (!target.matches('details[data-dropdown][open]')) return;
    const panel = target.querySelector('summary + *');
    panel.style.translate = '';
    const overflow = panel.getBoundingClientRect().right - (document.documentElement.clientWidth - 16);
    if (overflow > 0) panel.style.translate = `${-overflow}px`;
  },
  true, // toggle does not bubble
);

// Close filter and menu dropdowns on outside click or Escape
document.addEventListener('click', (event) => {
  document.querySelectorAll('details[data-dropdown][open]').forEach((details) => {
    if (!details.contains(event.target)) details.open = false;
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  document.querySelectorAll('details[data-dropdown][open]').forEach((details) => {
    details.open = false;
    details.querySelector('summary')?.focus();
  });
});

// Collection sort auto-submit
document.addEventListener('change', (event) => {
  if (!event.target.matches('[data-collection-sort]')) return;
  const url = new URL(window.location.href);
  url.searchParams.set('sort_by', event.target.value);
  url.searchParams.delete('page');
  window.location.href = url.toString();
});

// Intercept PDP forms and quick-add forms for AJAX cart drawer
document.addEventListener('submit', async (event) => {
  const form = event.target.closest('[data-product-form], [data-quick-add-form]');
  if (!form || !cartDrawer) return;
  event.preventDefault();

  const errorEl = form.querySelector('[data-product-form-error]');
  const submitBtn = form.querySelector('[data-product-submit], [data-quick-add-submit]');
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.hidden = true;
  }

  const prevText = submitBtn?.textContent;
  if (submitBtn) submitBtn.disabled = true;

  try {
    await cartDrawer.addItem(new FormData(form));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not add item to cart.';
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    }
    // Quick-add cards have no error slot, and sticky ATC submits a form that is off screen
    const rect = errorEl?.getBoundingClientRect();
    if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) cartDrawer.showError(message);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      if (prevText) submitBtn.textContent = prevText;
    }
  }
});
