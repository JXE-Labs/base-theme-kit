# JXE Base — Agent Guide (Online Store 2.0)

Lean, feature-rich Online Store 2.0 Shopify base theme used as the foundation for JXE Labs
D2C templates. Uses `sections/`, `templates/*.json`, `@theme` Theme Blocks,
`@app` app-block slots, and Sidekick-ready `sections/_blocks.liquid`.

## Architecture

```
layout/theme.liquid      → {% sections 'header-group' %} + <main> + {% sections 'footer-group' %} + {% sections 'overlay-group' %}
layout/password.liquid   → standalone password page wrapper
sections/header-group.json  → announcement-bar + header
sections/footer-group.json  → footer
sections/overlay-group.json → cart-drawer (accepts @theme and @app blocks)
sections/*.liquid        → drag-and-drop merchandising + main-* page sections (all with presets where addable)
sections/_blocks.liquid  → Sidekick AI-generated block wrapper
blocks/*.liquid          → public @theme reusable blocks (callout, icon-text, group, accordion-row, buy-buttons, contact-form, etc.)
snippets/*.liquid        → internal Liquid utilities (css-variables, image, product-card, facets, sort-by, localization-form, meta-tags, mobile-menu, search-drawer, sticky-atc)
templates/*.json         → Online Store 2.0 page compositions (gift_card.liquid stays .liquid)
config/                  → global settings_schema.json and settings_data.json
locales/                 → storefront and Theme Editor translations
frontend/                → Vite 8 + Tailwind v4 source (ignored on upload)
tests/                   → real Liquid + compiled assets tested in Chromium (ignored on upload)
assets/                  → single compiled base.css + jxe-theme.js, SVGs
```

## Branches

- **`jxe-base` is the main branch** (the default on GitHub). Commit, merge, tag, and release from it only. When someone says "merge to main", they mean `jxe-base`.
- **Never commit, merge, or push theme work to `main`**, locally or on GitHub. It only mirrors the upstream fork (`Shopify/skeleton-theme`) and must always equal `upstream/main`.
- **Touch `main` only when explicitly asked to sync the fork**, and only by fast-forwarding it to `upstream/main`.
- Name the branch in every push (`git push origin jxe-base`); never use `--all` or `--mirror`.

## Non-negotiable conventions

- **Zero business logic or regional defaults:** Never add merchant business rules (shipping thresholds, gift tiers, COD toggles, UPI nudges, WhatsApp numbers, currency symbols) to `config/settings_schema.json` or base templates. Keep Shopify Admin as source of truth, expose generic composable blocks (`callout`, `icon-text`, `accordion-row`, `@app`), and put vertical/regional copy only in template presets.
- **Online Store 2.0 drag-and-drop:** Every page template (except `gift_card.liquid`) is a `templates/*.json`. Merchandising sections carry `presets` so merchants can add/reorder them in Theme Editor.
- **Keep `blocks/` lean and public:** Add reusable `@theme` blocks in `blocks/`; do not create private `_*.liquid` micro-wrappers unless nesting genuinely requires one.
- **Enable `@app` slots:** `main-product`, `main-collection`, `main-cart`, `main-page`, `section`, `hero`, `footer`, `cart-drawer`, `_blocks`, and `blocks/group` accept `@app` blocks for reviews, checkout, upsells, and support widgets.
- **All CSS/JS through Vite 8:** Source lives in `frontend/entrypoints/` and `frontend/js/`. Compile to `assets/base.css` and `assets/jxe-theme.js` (`bun run build` / `bun run dev`). Load assets with native Shopify `asset_url` tags.
- **Reset stays inside `@layer base`:** Never add unlayered `* { margin: 0 }` rules — they override Tailwind v4 `@layer utilities`.
- **Naming:** Skip BEM on Tailwind markup. Use the `jxe-` prefix strictly for JS DOM IDs, custom events (`jxe:variant-change`), compiled bundle (`jxe-theme.js`), CSS custom properties/keyframes (`--jxe-*`, `jxe-marquee-scroll`), and non-Tailwind CSS classes (`.jxe-drawer`, `.jxe-marquee`, `.jxe-section-pad`, `.jxe-media-frame`, `.jxe-media-img`).
- **Merchant HTML:** Wrap every richtext, `page.content`, `article.content`, and description output in `.jxe-rte`; the Tailwind reset strips its headings, lists, and links otherwise.
- **Tokens:** Global config vars live in `config/settings_schema.json` → `snippets/css-variables.liquid` → mapped inside Tailwind v4 `@theme inline`.
- **Translations & routes:** Every user-facing string in Liquid uses `{{ 'key' | t }}` and every storefront path uses `routes.*` (pass them to JS via `data-*` attributes; JS keeps safe English/default-path fallbacks only when attributes are absent).
- **Whitespace:** Keep whitespace between an HTML tag name and a following Liquid delimiter (`<li {% ... %}`).
- **Accessibility:** Preserve skip-to-content link, `aria-live` / `role="alert"` regions, ≥40–44px mobile touch targets, WCAG AA contrast, and `prefers-reduced-motion` fallbacks.
- **Tests:** A bug fix or feature starts with a failing test in `tests/`. `helpers.mjs` stands in for Shopify's tags and filters, so checkout, Theme Editor, and Markets still need a check on a development store. CI also fails when committed `assets/` differ from a fresh build.

## Commands

```sh
bun install          # install Vite 8 + Tailwind v4
bun run dev          # vite build --watch (alongside shopify theme dev)
bun run build        # production assets/base.css + assets/jxe-theme.js
bun x playwright-core install chromium-headless-shell   # once, browser for the tests
bun run test         # build, then render the Liquid and test it in Chromium
bun run check        # shopify theme check
```
