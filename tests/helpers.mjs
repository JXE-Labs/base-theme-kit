import { readFileSync } from 'node:fs';
import { after } from 'node:test';
import { Liquid } from 'liquidjs';
import { chromium } from 'playwright-core';

/*
 * Renders the theme's real Liquid with small stand-ins for Shopify's tags and
 * filters, then opens it in Chromium with the compiled assets. Shopify itself is
 * not involved: check checkout and the Theme Editor on a development store.
 */
const root = new URL('../', import.meta.url);
export const read = (file) => readFileSync(new URL(file, root), 'utf8');
const locale = JSON.parse(read('locales/en.default.json'));

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const named = (args) => Object.fromEntries(args.filter(Array.isArray));

const engine = new Liquid({ root: [new URL('snippets', root).pathname], extname: '.liquid', strictFilters: true });

const filters = {
  t(key, ...args) {
    const text = key.split('.').reduce((node, part) => node?.[part], locale);
    if (typeof text !== 'string') throw new Error(`Missing translation: ${key}`);
    const values = named(args);
    const escape = key.endsWith('_html') ? String : escapeHtml;
    return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) => escape(values[name]));
  },
  json: (value) => JSON.stringify(value ?? null).replace(/</g, '\\u003c'),
  money: (cents) => `$${(cents / 100).toFixed(2)}`,
  money_without_currency: (cents) => (cents / 100).toFixed(2),
  image_url: (image, ...args) => `${image?.src ?? image}?width=${named(args).width}`,
  image_tag(url, ...args) {
    const { widths, ...attrs } = named(args);
    if (widths) attrs.srcset = widths.split(',').map((w) => `${url.split('?')[0]}?width=${w.trim()} ${w.trim()}w`).join(', ');
    const rendered = Object.entries({ alt: '', ...attrs }).filter(([, value]) => value != null);
    return `<img src="${url}" ${rendered.map(([name, value]) => `${name}="${value}"`).join(' ')}>`;
  },
  default_pagination: (paginate) => (paginate.pages > 1 ? '<span class="next"><a href="?page=2">Next</a></span>' : ''),
  payment_button: () => '<button type="button">Buy it now</button>',
  default_errors: () => '',
  structured_data: () => '{}',
  format_code: String,
  link_to: (text, url) => `<a href="${url}">${text}</a>`,
  inline_asset_content: () => '<svg></svg>',
  placeholder_svg_tag: () => '<svg></svg>',
  payment_type_svg_tag: () => '<svg></svg>',
  asset_url: (file) => `/assets/${file}`,
  shopify_asset_url: (file) => `/shopify/${file}`,
  stylesheet_tag: (url) => `<link rel="stylesheet" href="${url}">`,
  font_modify: (font, name, value) => ({ ...font, [name]: value }),
  font_face: (font) => `/* face: ${font.family} ${font.weight} ${font.style ?? 'normal'} */`,
  external_video_tag: () => '<iframe></iframe>',
  video_tag: () => '<video controls></video>',
  model_viewer_tag: () => '<div></div>',
  media_tag: () => '<div></div>',
};
for (const [name, filter] of Object.entries(filters)) engine.registerFilter(name, filter);

function blockTag(name, render) {
  engine.registerTag(name, {
    parse(token, remaining) {
      this.args = token.args;
      this.templates = [];
      while (remaining.length) {
        const next = remaining.shift();
        if (next.name === `end${name}`) return;
        this.templates.push(this.liquid.parser.parseToken(next, remaining));
      }
      throw new Error(`Missing end${name}`);
    },
    *render(ctx, emitter) {
      const scope = {};
      const [open, close] = render(this.args, ctx, scope);
      ctx.push(scope);
      emitter.write(open);
      yield this.liquid.renderer.renderTemplates(this.templates, ctx, emitter);
      emitter.write(close);
      ctx.pop();
    },
  });
}

for (const name of ['schema', 'doc']) {
  engine.registerTag(name, {
    parse(token, remaining) {
      while (remaining.length && remaining.shift().name !== `end${name}`);
    },
    render: () => '',
  });
}
blockTag('style', () => ['<style>', '</style>']);
blockTag('form', (args, ctx, scope) => {
  const type = args.match(/^'([^']+)'/)[1];
  // Shopify prints this same error into the page
  if (type === 'product' && !ctx.getSync(['product'])) throw new Error('product form must be given a product');
  scope.form = ctx.getSync(['submitted']) ?? {};
  const attrs = [...args.matchAll(/(id|class|data-[\w-]+): (?:'([^']*)'|(\w+))/g)].map(([, name, text, variable]) => `${name}="${text ?? ctx.getSync([variable])}"`);
  return [`<form method="post" action="/form/${type}" ${attrs.join(' ')}>`, '</form>'];
});
blockTag('paginate', (args, ctx, scope) => {
  const [, path, size] = args.match(/^([\w.]+) by (\d+)/);
  const [name, child] = path.split('.');
  const items = ctx.getSync(path.split('.'));
  const visible = items.slice(0, Number(size));
  scope[name] = child ? { ...ctx.getSync([name]), [child]: visible } : visible;
  scope.paginate = { pages: Math.ceil(items.length / size) };
  return ['', ''];
});
engine.registerTag('layout', { parse() {}, render: () => '' });
engine.registerTag('content_for', { parse() {}, render: (ctx, emitter) => emitter.write(ctx.getSync(['blocks_html']) ?? '') });

const routes = {
  root_url: '/',
  cart_url: '/cart',
  cart_add_url: '/cart/add',
  cart_change_url: '/cart/change',
  cart_update_url: '/cart/update',
  search_url: '/search',
  predictive_search_url: '/search/suggest',
  product_recommendations_url: '/recommendations/products',
  all_products_collection_url: '/collections/all',
  collections_url: '/collections',
};

export const schemaOf = (file) => JSON.parse(read(file).match(/{% schema %}([\s\S]*?){% endschema %}/)?.[1] ?? '{}');
const defaultsOf = (settings = []) => Object.fromEntries(settings.filter((s) => s.id).map((s) => [s.id, s.default]));

/** Render a theme file. `settings` go on top of the file's own schema defaults and `theme` on top of the global ones; `submitted` is Shopify's `form` object after a submit. */
export function render(file, { settings, theme, blocks = [], index = 1, ...context } = {}) {
  const values = { ...defaultsOf(schemaOf(file).settings), ...settings };
  const globals = {
    routes,
    shop: { name: 'Test shop', money_format: '${{amount}}', policies: [], enabled_payment_types: [] },
    cart: { item_count: 0, items: [], total_price: 0 },
    settings: { ...themeSettings, ...theme },
    localization: { available_countries: [], available_languages: [] },
    section: { id: 'main', index, settings: values, blocks },
    block: { settings: values },
    ...context,
  };
  return engine.parseAndRenderSync(read(file), {}, { globals });
}

const font = { family: 'Arial', fallback_families: 'sans-serif', weight: 400 };
const { color_schemes: schemes } = JSON.parse(read('config/settings_data.json')).current;
const themeSettings = {
  ...defaultsOf(JSON.parse(read('config/settings_schema.json')).flatMap((group) => group.settings ?? [])),
  type_font_1: font,
  type_font_2: font,
  type_font_mono: { family: 'Test Mono', fallback_families: 'monospace', weight: 400 },
  color_schemes: Object.entries(schemes).map(([id, scheme]) => ({ id, ...scheme })),
  default_color_scheme: { id: 'scheme-1', ...schemes['scheme-1'] },
};
export const themeStyle = engine.parseAndRenderSync(read('snippets/css-variables.liquid'), { settings: themeSettings });

let browser;
after(() => browser?.close());

export const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
export const tablet = { viewport: { width: 768, height: 1024 } };
export const desktop = { viewport: { width: 1440, height: 900 } };

/**
 * Open rendered HTML in Chromium. `api` maps a path to a response body, or to a
 * function of the request; requests to anything else are recorded and get a 404.
 */
export async function open(html, { device = desktop, path = '/', api = {}, ...context } = {}) {
  browser ??= await chromium.launch();
  const page = await (await browser.newContext({ ...device, ...context })).newPage();
  page.setDefaultTimeout(5000);
  page.requests = [];
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(error.message));

  await page.route('**/*', async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname in api) {
      page.requests.push({ path: pathname, url: request.url(), body: request.postData() });
      const body = typeof api[pathname] === 'function' ? await api[pathname](request) : api[pathname];
      if (typeof body === 'string') return route.fulfill({ contentType: 'text/html', body });
      const { status = 200, ...json } = body;
      return route.fulfill({ status, json });
    }
    if (pathname.startsWith('/assets/')) {
      return route.fulfill({ contentType: pathname.endsWith('.css') ? 'text/css' : 'text/javascript', body: read(pathname.slice(1)) });
    }
    if (request.resourceType() === 'image') {
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"/>' });
    }
    if (request.isNavigationRequest()) {
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${themeStyle}<link rel="stylesheet" href="/assets/base.css"></head><body>${html}<script type="module" src="/assets/jxe-theme.js"></script></body></html>`,
      });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  await page.goto(`https://shop.test${path}`);
  return page;
}
