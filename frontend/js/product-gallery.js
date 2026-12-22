/**
 * Simple clickable thumbnail switcher for the PDP gallery.
 */
export function initProductGallery() {
  document.querySelectorAll('[data-product-gallery]').forEach((gallery) => {
    const mainImg = gallery.querySelector('[data-gallery-main] img');
    const thumbs = [...gallery.querySelectorAll('[data-gallery-thumb]')];
    if (!mainImg || thumbs.length < 2) return;

    thumbs.forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const src = thumb.dataset.src;
        const alt = thumb.dataset.alt || '';
        if (!src) return;
        mainImg.src = src;
        mainImg.removeAttribute('srcset');
        mainImg.alt = alt;

        thumbs.forEach((btn) => {
          btn.setAttribute('aria-current', btn === thumb ? 'true' : 'false');
          btn.classList.toggle('border-neutral-900', btn === thumb);
          btn.classList.toggle('border-neutral-200', btn !== thumb);
        });
      });
    });
  });
}
