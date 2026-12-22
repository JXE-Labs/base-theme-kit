/**
 * Lazy-loads Shopify's native Product Recommendations section
 * via Section Rendering API (?section_id=...) when scrolled near viewport.
 */
export function initRecommendations() {
  const containers = document.querySelectorAll('[data-recommendations-url]');
  if (!containers.length) return;

  async function load(container) {
    const url = container.dataset.recommendationsUrl;
    if (!url || container.dataset.loaded === 'true') return;
    container.dataset.loaded = 'true';

    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const incoming = doc.querySelector('[data-recommendations-body]');
      if (!incoming || !incoming.children.length) {
        container.hidden = true;
        return;
      }
      const target = container.querySelector('[data-recommendations-body]');
      if (target) {
        if (incoming.getAttribute('style')) {
          target.setAttribute('style', incoming.getAttribute('style'));
        }
        target.replaceChildren(...incoming.childNodes);
      }
    } catch {
      container.hidden = true;
    }
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            load(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '250px' },
    );
    containers.forEach((node) => observer.observe(node));
  } else {
    containers.forEach(load);
  }
}
