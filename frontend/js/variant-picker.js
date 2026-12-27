import { formatMoney } from './money.js';
import { showMedia } from './product-gallery.js';

/**
 * Syncs radio-backed variant option pills with product.variants JSON,
 * hidden input[name="id"], selling plans, displayed price, availability, and emits
 * `jxe:variant-change` for Sticky Mobile ATC.
 */
export function initVariantPickers(scope = document) {
  scope.querySelectorAll('[data-product-root]').forEach((root) => {
    const variantsNode = root.querySelector('[data-variants]');
    const idInput = root.querySelector('[data-variant-id-input]');
    const priceEl = root.querySelector('[data-product-price]');
    const compareEl = root.querySelector('[data-product-compare-price]');
    const unitPriceEl = root.querySelector('[data-product-unit-price]');
    const submitBtn = root.querySelector('[data-product-submit]');
    const paymentBtnWrap = root.querySelector('[data-payment-button-wrap]');
    const picker = root.querySelector('[data-variant-picker]');
    const plansEl = root.querySelector('[data-selling-plans]');

    if (!variantsNode || !idInput) return;

    let variants = [];
    try {
      variants = JSON.parse(variantsNode.textContent || '[]');
    } catch {
      return;
    }

    // Set only for products above Liquid's 250-variant cap
    const variantsUrl = picker?.dataset.variantsUrl;
    if (!variants.length && !variantsUrl) return;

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

    let controller;

    async function fetchVariant() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      if (submitBtn) submitBtn.disabled = true;
      if (paymentBtnWrap) paymentBtnWrap.hidden = true;

      const url = new URL(variantsUrl, window.location.origin);
      const ids = [...picker.querySelectorAll('input[type="radio"]:checked')].map((input) => input.dataset.optionValueId);
      url.searchParams.set('section_id', picker.dataset.sectionId);
      url.searchParams.set('option_values', ids.join(','));

      try {
        const res = await fetch(url, { signal });
        if (!res.ok) throw new Error('Variant fetch failed');
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
        if (signal.aborted) return;
        variants = JSON.parse(doc.querySelector('[data-variants]').textContent);
        picker.querySelectorAll('input[type="radio"]').forEach((input) => {
          const incoming = doc.getElementById(input.id);
          if (incoming) input.dataset.optionAvailable = incoming.dataset.optionAvailable;
        });
      } catch {
        if (signal.aborted) return;
        variants = [];
      }
      applyVariant();
    }

    /** Shows the plans this variant offers and returns the chosen one, or undefined for a one-time purchase. */
    function syncPlans(variant) {
      if (!plansEl) return undefined;
      const inputs = [...plansEl.querySelectorAll('input[type="radio"]')];
      inputs.forEach((input) => {
        const row = input.closest('label');
        const plan = variant.plans[input.value];
        const offered = input.value ? Boolean(plan) : !variant.requires_plan;
        input.disabled = !offered;
        row.hidden = !offered;
        if (!offered) return;
        row.querySelector('[data-plan-price]').textContent = formatMoney((plan || variant).price, moneyFormat);
        if (plan) row.querySelector('[data-plan-note]').textContent = plan.note;
      });
      plansEl.hidden = Object.keys(variant.plans).length === 0;

      const offered = inputs.filter((input) => !input.disabled);
      const chosen = offered.find((input) => input.checked) || offered[0];
      if (chosen) chosen.checked = true;
      plansEl.querySelector('[data-selling-plan-input]').value = chosen?.value || '';
      return variant.plans[chosen?.value];
    }

    function emit(variant, price) {
      root.dispatchEvent(
        new CustomEvent('jxe:variant-change', {
          bubbles: true,
          detail: {
            variant,
            formattedPrice: variant ? formatMoney(price, moneyFormat) : '',
            labelAdd,
            labelSoldOut,
            labelUnavailable,
          },
        }),
      );
    }

    function applyVariant() {
      const selectedOptions = getSelectedOptions();
      if (!variantsUrl) updateOptionAvailability(selectedOptions);

      // A product without options has one variant and no pills to match
      const variant = selectedOptions.length
        ? variants.find((v) => v.options.every((opt, i) => opt === selectedOptions[i]))
        : variants[0];

      if (!variant) {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = labelUnavailable;
        }
        if (paymentBtnWrap) paymentBtnWrap.hidden = true;
        emit(null);
        return;
      }

      const variantChanged = idInput.value !== String(variant.id);
      idInput.value = String(variant.id);

      const plan = syncPlans(variant);
      const { price, compare_at_price: comparePrice, unit_price: unitPrice } = plan || variant;

      if (priceEl) {
        priceEl.textContent = formatMoney(price, moneyFormat);
      }

      if (compareEl) {
        if (comparePrice && comparePrice > price) {
          compareEl.textContent = formatMoney(comparePrice, moneyFormat);
          compareEl.hidden = false;
        } else {
          compareEl.textContent = '';
          compareEl.hidden = true;
        }
      }

      if (unitPriceEl) {
        if (unitPrice != null && variant.unit_price_label) {
          unitPriceEl.textContent = `${formatMoney(unitPrice, moneyFormat)} / ${variant.unit_price_label}`;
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
      if (variantChanged && variant.featured_image) {
        const gallery = root.querySelector('[data-product-gallery]');
        if (gallery) showMedia(gallery, { src: variant.featured_image, alt: variant.title });
      }

      // Keep URL shareable without reloading
      if (variant.id) {
        const url = new URL(window.location.href);
        url.searchParams.set('variant', String(variant.id));
        const planId = plansEl?.querySelector('[data-selling-plan-input]').value;
        if (planId) url.searchParams.set('selling_plan', planId);
        else url.searchParams.delete('selling_plan');
        window.history.replaceState({}, '', url);
      }

      emit(variant, price);
    }

    if (picker) {
      picker.addEventListener('change', variantsUrl ? fetchVariant : applyVariant);
    }

    plansEl?.addEventListener('change', applyVariant);

    // Set initial availability flags cleanly
    if (!variantsUrl) updateOptionAvailability(getSelectedOptions());
  });
}
