import { formatMoney } from './money.js';

/**
 * Syncs radio-backed variant option pills with product.variants JSON,
 * hidden input[name="id"], displayed price, availability, and emits
 * `jxe:variant-change` for Sticky Mobile ATC.
 */
export function initVariantPickers() {
  document.querySelectorAll('[data-product-root]').forEach((root) => {
    const variantsNode = root.querySelector('[data-variants]');
    const idInput = root.querySelector('[data-variant-id-input]');
    const priceEl = root.querySelector('[data-product-price]');
    const compareEl = root.querySelector('[data-product-compare-price]');
    const unitPriceEl = root.querySelector('[data-product-unit-price]');
    const submitBtn = root.querySelector('[data-product-submit]');
    const paymentBtnWrap = root.querySelector('[data-payment-button-wrap]');
    const picker = root.querySelector('[data-variant-picker]');

    if (!variantsNode || !idInput) return;

    let variants = [];
    try {
      variants = JSON.parse(variantsNode.textContent || '[]');
    } catch {
      return;
    }
    if (!variants.length) return;

    const moneyFormat = root.dataset.moneyFormat || '{{amount}}';
    const labelAdd = submitBtn?.dataset.labelAdd || 'Add to cart';
    const labelSoldOut = submitBtn?.dataset.labelSoldOut || 'Sold out';
    const labelUnavailable = submitBtn?.dataset.labelUnavailable || 'Unavailable';

    function getSelectedOptions() {
      if (!picker) return [];
      const groups = [...picker.querySelectorAll('[data-option-position]')];
      return groups.map((group) => {
        const checked = group.querySelector('input[type="radio"]:checked');
        return checked ? checked.value : null;
      });
    }

    function updateOptionAvailability(selectedOptions) {
      if (!picker) return;
      picker.querySelectorAll('[data-option-position]').forEach((group, groupIndex) => {
        group.querySelectorAll('input[type="radio"]').forEach((input) => {
          const candidate = selectedOptions.slice();
          candidate[groupIndex] = input.value;
          const existsAvailable = variants.some(
            (v) => v.available && v.options.every((opt, i) => candidate[i] == null || opt === candidate[i]),
          );
          input.dataset.optionAvailable = existsAvailable ? 'true' : 'false';
        });
      });
    }

    function emit(variant) {
      root.dispatchEvent(
        new CustomEvent('jxe:variant-change', {
          bubbles: true,
          detail: {
            variant,
            formattedPrice: variant ? formatMoney(variant.price, moneyFormat) : '',
            labelAdd,
            labelSoldOut,
            labelUnavailable,
          },
        }),
      );
    }

    function applyVariant() {
      const selectedOptions = getSelectedOptions();
      updateOptionAvailability(selectedOptions);

      const variant = variants.find((v) =>
        v.options.every((opt, i) => opt === selectedOptions[i]),
      );

      if (!variant) {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = labelUnavailable;
        }
        if (paymentBtnWrap) paymentBtnWrap.hidden = true;
        emit(null);
        return;
      }

      idInput.value = String(variant.id);

      if (priceEl) {
        priceEl.textContent = formatMoney(variant.price, moneyFormat);
      }

      if (compareEl) {
        if (variant.compare_at_price && variant.compare_at_price > variant.price) {
          compareEl.textContent = formatMoney(variant.compare_at_price, moneyFormat);
          compareEl.hidden = false;
        } else {
          compareEl.textContent = '';
          compareEl.hidden = true;
        }
      }

      if (unitPriceEl) {
        if (variant.unit_price != null && variant.unit_price_label) {
          unitPriceEl.textContent = `${formatMoney(variant.unit_price, moneyFormat)} / ${variant.unit_price_label}`;
          unitPriceEl.hidden = false;
        } else {
          unitPriceEl.textContent = '';
          unitPriceEl.hidden = true;
        }
      }

      if (submitBtn) {
        submitBtn.disabled = !variant.available;
        submitBtn.textContent = variant.available ? labelAdd : labelSoldOut;
      }

      if (paymentBtnWrap) {
        paymentBtnWrap.hidden = !variant.available;
      }

      // Swap PDP main gallery image and sync active thumbnail when variant has its own image
      if (variant.featured_image) {
        const mainImg = root.querySelector('[data-gallery-main] img');
        if (mainImg) {
          mainImg.removeAttribute('srcset');
          mainImg.removeAttribute('sizes');
          mainImg.src = variant.featured_image;
          mainImg.alt = variant.title || mainImg.alt;
        }

        const targetPath = variant.featured_image.split('?')[0];
        root.querySelectorAll('[data-gallery-thumb]').forEach((thumb) => {
          const isMatch = (thumb.dataset.src || '').split('?')[0] === targetPath;
          thumb.setAttribute('aria-current', isMatch ? 'true' : 'false');
          thumb.classList.toggle('border-ink', isMatch);
          thumb.classList.toggle('border-border', !isMatch);
        });
      }

      // Keep URL shareable without reloading
      if (variant.id) {
        const url = new URL(window.location.href);
        url.searchParams.set('variant', String(variant.id));
        window.history.replaceState({}, '', url);
      }

      emit(variant);
    }

    if (picker) {
      picker.addEventListener('change', applyVariant);
    }

    // Set initial availability flags cleanly
    updateOptionAvailability(getSelectedOptions());
  });
}
