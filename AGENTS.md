# JXE Base v0.2 — Agent Guide (Online Store 2.0)

Lean, feature-rich Online Store 2.0 Shopify base theme used as the foundation for JXE Labs
D2C templates. Uses `sections/`, `templates/*.json`, `@theme` Theme Blocks,
`@app` app-block slots, and Sidekick-ready `sections/_blocks.liquid`.

## Architecture

```
layout/theme.liquid      → {% sections 'header-group' %} + <main> + {% sections 'footer-group' %} + cart-drawer + menu/search snippets
sections/header-group.json  → announcement-bar + header
sections/footer-group.json  → footer
sections/*.liquid        → drag-and-drop merchandising + main-* page sections (all with presets where addable)
sections/_blocks.liquid  → Sidekick AI-generated block wrapper
blocks/*.liquid          → public @theme reusable blocks (zero _*.liquid micro-wrapper bloat)
snippets/*.liquid        → internal Liquid utilities (css-variables, image, product-card, trust-strip, mobile-menu, search-drawer, sticky-atc)
templates/*.json         → Online Store 2.0 page compositions (gift_card.liquid stays .liquid)
frontend/                → Vite 8 + Tailwind v4 source (ignored on upload)
assets/                  → compiled base.css + jxe-theme.js, critical.css, horizon-borrowed.css, SVGs
```

## Non-negotiable conventions

- **Online Store 2.0 drag-and-drop:** Every page template (except `gift_card.liquid`) is a `templates/*.json`. Merchandising sections carry `presets` so merchants can add/reorder them in Theme Editor.
- **Keep `blocks/` lean and public:** Add reusable `@theme` blocks in `blocks/`; do not create private `_*.liquid` micro-wrappers unless nesting genuinely requires one.
- **Enable `@app` slots:** `main-product`, `main-collection`, `main-cart`, `main-page`, `section`, `hero`, and `footer` accept `@app` blocks for reviews, checkout, and WhatsApp widgets.
- **All CSS/JS through Vite 8:** Source lives in `frontend/entrypoints/` and `frontend/js/`. Compile to `assets/base.css` and `assets/jxe-theme.js` (`bun run build` / `bun run dev`). Load assets with native Shopify `asset_url` tags.
- **Reset stays inside `@layer base`:** Never add unlayered `* { margin: 0 }` rules — they override Tailwind v4 `@layer utilities`.
- **Naming:** Skip BEM on Tailwind markup. Use the `jxe-` prefix strictly for JS DOM IDs, custom events (`jxe:variant-change`), compiled bundle (`jxe-theme.js`), and non-Tailwind CSS classes (`.jxe-drawer`, `.jxe-marquee`).
- **Tokens:** Global config vars live in `config/settings_schema.json` → `snippets/css-variables.liquid` → mapped inside Tailwind v4 `@theme inline`.
- **Translations & routes:** Every user-facing string uses `{{ 'key' | t }}`. Every storefront path uses `routes.*` (never hardcode `/cart`, `/search`, `/collections`).
- **Whitespace:** Keep whitespace between an HTML tag name and a following Liquid delimiter (`<li {% ... %}`).
- **Accessibility:** Preserve skip-to-content link, `aria-live` / `role="alert"` regions, ≥40–44px mobile touch targets, WCAG AA contrast, and `prefers-reduced-motion` fallbacks.

## Commands

```sh
bun install          # install Vite 8 + Tailwind v4
bun run dev          # vite build --watch (alongside shopify theme dev)
bun run build        # production assets/base.css + assets/jxe-theme.js
bun run check        # shopify theme check
```
