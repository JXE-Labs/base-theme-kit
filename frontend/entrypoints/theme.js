import { initHeaderHeight } from '../js/header-height.js';
import { initCartDrawer } from '../js/cart-drawer.js';
import { initVariantPickers } from '../js/variant-picker.js';
import { initStickyAtc } from '../js/sticky-atc.js';

initHeaderHeight();
const cartDrawer = initCartDrawer();
initVariantPickers();
initStickyAtc();

// Intercept PDP forms for AJAX add-to-cart; leave native submit intact if drawer is absent
if (cartDrawer) {
  document.querySelectorAll('[data-product-form]').forEach((form) => {
    const errorEl = form.querySelector('[data-product-form-error]');
    const submitBtn = form.querySelector('[data-product-submit]');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }

      const prevText = submitBtn?.textContent;
      if (submitBtn) {
        submitBtn.disabled = true;
      }

      try {
        await cartDrawer.addItem(new FormData(form));
      } catch (err) {
        if (errorEl) {
          errorEl.textContent = err instanceof Error ? err.message : 'Could not add item to cart.';
          errorEl.hidden = false;
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          if (prevText) submitBtn.textContent = prevText;
        }
      }
    });
  });
}
