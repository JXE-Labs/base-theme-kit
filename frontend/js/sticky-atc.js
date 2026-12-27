/**
 * Bottom-anchored mobile ATC bar. Appears when the main PDP Add-to-Cart
 * scrolls out of view and mirrors `jxe:variant-change`.
 */
export function initStickyAtc(scope = document) {
  const bar = scope.querySelector('[data-sticky-atc]');
  const root = scope.querySelector('[data-product-root]');
  const mainSubmit = root?.querySelector('[data-product-submit]');
  const form = root?.querySelector('[data-product-form]');

  if (!bar || !root || !mainSubmit || !form) return;

  const variantEl = bar.querySelector('[data-sticky-atc-variant]');
  const priceEl = bar.querySelector('[data-sticky-atc-price]');
  const button = bar.querySelector('[data-sticky-atc-button]');

  button?.addEventListener('click', () => {
    if (mainSubmit.disabled) return;
    form.requestSubmit(mainSubmit);
  });

  root.addEventListener('jxe:variant-change', (event) => {
    const { variant, formattedPrice, labelAdd, labelSoldOut, labelUnavailable } = event.detail || {};

    if (!variant) {
      if (button) {
        button.disabled = true;
        button.textContent = labelUnavailable || 'Unavailable';
      }
      return;
    }

    if (variantEl) {
      variantEl.textContent = variant.title === 'Default Title' ? '' : variant.title;
    }
    if (priceEl) {
      priceEl.textContent = formattedPrice;
    }
    if (button) {
      button.disabled = !variant.available;
      button.textContent = variant.available ? (labelAdd || 'Add to cart') : (labelSoldOut || 'Sold out');
    }
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      // A busy page can deliver several entries at once, oldest first
      (entries) => {
        bar.hidden = entries.at(-1).isIntersecting;
      },
      { threshold: 0 },
    );
    observer.observe(mainSubmit);
  }
}
