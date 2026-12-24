import { initHeaderHeight } from '../js/header-height.js';
import { initCartDrawer } from '../js/cart-drawer.js';
import { initVariantPickers } from '../js/variant-picker.js';
import { initStickyAtc } from '../js/sticky-atc.js';
import { initSearchDrawer } from '../js/search-drawer.js';
import { initProductGallery } from '../js/product-gallery.js';
import { initRecommendations } from '../js/recommendations.js';

initHeaderHeight();
const cartDrawer = initCartDrawer();
initVariantPickers();
initStickyAtc();
initSearchDrawer();
initProductGallery();
initRecommendations();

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
document.querySelectorAll('dialog.jxe-drawer').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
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

// Close collection filter dropdowns on outside click or Escape
document.addEventListener('click', (event) => {
  document.querySelectorAll('details[data-filter-details][open]').forEach((details) => {
    if (!details.contains(event.target)) details.open = false;
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  document.querySelectorAll('details[data-filter-details][open]').forEach((details) => {
    details.open = false;
    details.querySelector('summary')?.focus();
  });
});

// Collection sort auto-submit
document.querySelectorAll('[data-collection-sort]').forEach((select) => {
  select.addEventListener('change', () => {
    const url = new URL(window.location.href);
    url.searchParams.set('sort_by', select.value);
    window.location.href = url.toString();
  });
});

// Intercept PDP forms and quick-add forms for AJAX cart drawer
if (cartDrawer) {
  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-product-form], [data-quick-add-form]');
    if (!form) return;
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
}
