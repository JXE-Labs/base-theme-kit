export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Shopify CDN image resized for 48-64px thumbnails at 2x density. */
export function thumbnailUrl(src) {
  const url = new URL(src, window.location.origin);
  if (!/^https?:$/.test(url.protocol)) return '';
  url.searchParams.set('width', '128');
  return url.toString();
}
