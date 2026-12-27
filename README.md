# JXE Base Theme

Lean Online Store 2.0 Shopify base theme for JXE Labs D2C templates. Uses `sections/`, `templates/*.json`, `@theme` blocks, `@app` slots, and Vite 8 + Tailwind CSS v4.

## Quick start

```sh
bun install
bun run build        # compiles assets/base.css and assets/jxe-theme.js
bun run dev          # vite build --watch (run alongside shopify theme dev)
bun x playwright-core install chromium-headless-shell   # once, browser for the tests
bun run test         # build, then render the Liquid and test it in Chromium
bun run check        # shopify theme check
```

Connect to a development store:

```sh
shopify theme dev --store <store-name>.myshopify.com
```

## Structure

```
layout/       Page wrappers (theme.liquid, password.liquid)
sections/     Drag-and-drop merchandising + main-* page sections + header/footer groups
blocks/       Public @theme reusable blocks
snippets/     Internal Liquid utilities (css-variables, image, product-card, meta-tags, drawers, sticky-atc)
templates/    Online Store 2.0 JSON compositions (gift_card.liquid stays .liquid)
tests/        Browser and theme tests (ignored on Shopify upload)
frontend/     Vite 8 + Tailwind v4 source (ignored on Shopify upload)
assets/       Compiled base.css, jxe-theme.js, and static SVGs
config/       Global theme settings schema and defaults
locales/      Storefront and Theme Editor translations
```

See [AGENTS.md](./AGENTS.md) for architecture rules and conventions.

## Releases

Managed with `git-cliff` via `.github/workflows/release.yml` (creates/updates GitHub Releases from Conventional Commits on `v*` tags).

1. Bump `version` in `package.json`, `theme_version` in `config/settings_schema.json`, and the version in `sections/footer.liquid` (tests check that they match).
2. Commit as `chore(release): vX.Y.Z`.
3. Push `jxe-base` and wait for CI to pass.
4. Tag: `git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z`.

## License

MIT — forked from [Shopify/skeleton-theme](https://github.com/Shopify/skeleton-theme). See [LICENSE.md](./LICENSE.md).
