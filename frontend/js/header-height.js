/**
 * Keeps --header-height synced with the actual rendered header height.
 * Complements the inline pre-paint measurement in layout/theme.liquid.
 */
export function initHeaderHeight() {
  const header = document.querySelector('#header-component');
  if (!header) return;

  const update = () => {
    document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
  };

  update();

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(update);
    observer.observe(header);
  } else {
    window.addEventListener('resize', update, { passive: true });
  }
}
