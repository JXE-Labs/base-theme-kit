/**
 * Shows one media item in the PDP gallery and marks its thumbnail. `embed` is
 * the <template> holding a video or 3D model; without it `src` shows as an image.
 */
export function showMedia(gallery, { src, alt, embed }) {
  const main = gallery.querySelector('[data-gallery-main]');
  const mainImg = main?.querySelector('.image img');
  if (!mainImg || !src) return;

  main.querySelector('[data-gallery-embed]')?.remove();
  mainImg.parentElement.classList.toggle('hidden', Boolean(embed));
  if (embed) {
    main.append(embed.content.cloneNode(true));
  } else {
    mainImg.removeAttribute('srcset');
    mainImg.removeAttribute('sizes');
    mainImg.src = src;
    mainImg.alt = alt || mainImg.alt;
  }

  const path = src.split('?')[0];
  gallery.querySelectorAll('[data-gallery-thumb]').forEach((thumb) => {
    const isMatch = (thumb.dataset.src || '').split('?')[0] === path;
    thumb.setAttribute('aria-current', isMatch ? 'true' : 'false');
    thumb.classList.toggle('border-ink', isMatch);
    thumb.classList.toggle('border-border', !isMatch);
  });
}

export function initProductGallery(scope = document) {
  scope.querySelectorAll('[data-product-gallery]').forEach((gallery) => {
    gallery.addEventListener('click', (event) => {
      const thumb = event.target.closest('[data-gallery-thumb]');
      if (!thumb) return;
      showMedia(gallery, { src: thumb.dataset.src, alt: thumb.dataset.alt, embed: thumb.querySelector('template') });
    });
  });
}
