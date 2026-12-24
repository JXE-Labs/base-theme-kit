/** Shopify CDN image resized for 48-64px thumbnails at 2x density. */
export function thumbnailUrl(src) {
  const url = new URL(src, window.location.origin);
  url.searchParams.set('width', '128');
  return url.toString();
}
