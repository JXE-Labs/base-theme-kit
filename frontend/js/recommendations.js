/**
 * Loads Shopify's native Product Recommendations section immediately on PDP
 * load via Section Rendering API (?section_id=...) so recommendations are
 * ready by the time the shopper scrolls down.
 */
export function initRecommendations(scope = document) {
  const containers = scope.querySelectorAll('[data-recommendations-url]');
  if (!containers.length) return;

  async function load(container) {
    const url = container.dataset.recommendationsUrl;
    if (!url || container.dataset.loaded === 'true') return;
    container.dataset.loaded = 'true';

    const target = container.querySelector('[data-recommendations-body]');

    try {
      const res = await fetch(url);
      if (!res.ok) {
        if (target) target.style.minHeight = '';
        return;
      }
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const incoming = doc.querySelector('[data-recommendations-body]');
      if (!target) return;

      if (!incoming || !incoming.children.length) {
        target.style.minHeight = '';
        target.replaceChildren();
        return;
      }

      if (incoming.className) {
        target.className = incoming.className;
      }
      if (incoming.getAttribute('style')) {
        target.setAttribute('style', incoming.getAttribute('style'));
      }
      target.style.minHeight = '';
      target.replaceChildren(...incoming.childNodes);
    } catch {
      if (target) target.style.minHeight = '';
    }
  }

  containers.forEach(load);
}
