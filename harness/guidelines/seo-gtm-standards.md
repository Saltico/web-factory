# SEO & GTM Standards Checklist

Practical checklist the 03-seo-auditor can verify line by line on any generated Astro project.

## Title & Meta

- [ ] Every page has a unique `<title>` between 50-60 characters.
- [ ] Every page has a `<meta name="description">` between 140-160 characters.
- [ ] Exactly one `<h1>` per page.
- [ ] Heading order is logical (no skipped levels: h1 -> h2 -> h3, etc.).

## Images

- [ ] Every `<img>` has a descriptive `alt` attribute (or `alt=""` for decorative images).
- [ ] Images use optimized formats (`.avif` / `.webp`) via `astro:assets` (reusable `Img.astro`: `<picture>` with avif + webp, `srcset` and `sizes`); images live in `src/assets/img`, not `public/`.
- [ ] All `<img>` tags declare explicit `width` and `height` to avoid CLS.
- [ ] Original source images are at most 2560 px wide; no multi-MB originals in `dist/` (`dist/_astro` has no unreferenced originals).
- [ ] Only the LCP image per page is `loading="eager"` + `fetchpriority="high"`; every other image is lazy (a logo in the header may be eager).
- [ ] 0 `background-attachment: fixed` in the built CSS.
- [ ] No large images as CSS backgrounds (`background: url()`) without optimization: use a positioned `<Img>` with `object-fit` instead.

## GTM / Analytics

- [ ] `PUBLIC_GTM_ID` is present in `.env` when `features.gtm_id` is set in site-spec.json.
- [ ] GTM snippet is injected exactly once in `<head>` (no duplicates).
- [ ] No duplicate analytics scripts (GTM + GA4 should not both fire the same pageview unless intended).
- [ ] GTM has priority: if `PUBLIC_GTM_ID` is set, the built HTML has NO direct `gtag/js` snippet (never GTM and direct gtag at once); direct GA4 only when there is no GTM.
- [ ] Consent banner is rendered only when GTM or GA4 is configured (no IDs: 0 banner, 0 consent default, 0 preferences button).
- [ ] Banner text explains what is stored and what for (analytics, aggregate measurement), not used for ads unless stated, and that declining does not affect browsing.
- [ ] Banner does not link to non-existent pages (no `/cookies` link without a real page).
- [ ] Consent `default` is inline in `<head>`, before GTM/GA4, with the 4 signals (`ad_storage`, `ad_user_data`, `ad_personalization`, `analytics_storage`) denied, and appears once.
- [ ] A visible way to reopen and change consent exists (footer "Preferencias de cookies" button, `data-consent-open`), and changing to declined sends an update to `denied`.

## Canonical & Open Graph

- [ ] Every page has a `<link rel="canonical" href="...">` built from `site.domain` + page route.
- [ ] `og:title` is present on every page.
- [ ] `og:description` is present on every page.
- [ ] `og:image` is present on every page (falls back to `seo.defaultImage`).
- [ ] The default `og:image` is JPG or PNG, 1200x630, absolute URL, with `og:image:width`, `og:image:height` and `og:image:type`. NEVER AVIF/WebP as the default og:image (many scrapers do not support them).
- [ ] No leftover template values in meta/JSON-LD (e.g. `og:site_name` "Astro Template"): site name comes from project config/env.
- [ ] `twitter:card` meta tag is set (at least `summary` or `summary_large_image`).
- [ ] With i18n, `hreflang="x-default"` points to the default-locale version (e.g. `/en/x` -> `/x`), not to the current page's canonical.

## Accessibility

- [ ] WCAG AA contrast: 4.5:1 for body text, 3:1 for large text.
- [ ] All interactive elements are keyboard-navigable.
- [ ] `<html lang="...">` is set using `site.language` or `site.locale`.
- [ ] A skip-to-content link is the first focusable element in `<body>`.

## Performance & SSG

- [ ] `output` is set to `"static"` in `astro.config`.
- [ ] A single external CSS stylesheet, hashed, cacheable and immutable (`build.inlineStylesheets: 'auto'`, `/_astro/*.css`): built HTML has exactly 1 `<link rel="stylesheet">` per page and no other render-blocking stylesheets; JS is deferred. Fonts are self-hosted.
- [ ] Prefetch is active (`prefetch: { prefetchAll: true, defaultStrategy: 'hover' }` in `astro.config`).
- [ ] The canonical URL (no trailing slash, `trailingSlash: 'never'`) is served directly with 200, no redirect, on the target hosting (verify with `curl -I`: `format: 'file'` on static hosts such as GitHub Pages, `'directory'` with the node adapter).
- [ ] Fonts are self-hosted (woff2, subset latin, `src/assets/fonts`, `@font-face` with `font-display: swap`); NO external Google Fonts (0 `fonts.googleapis.com` / `fonts.gstatic.com` in the HTML). At most 2 critical fonts preloaded (`crossorigin`), and the preload paths exist in `dist/`. OFL license files kept.
- [ ] `sitemap.xml` is generated (via `@astrojs/sitemap`).
- [ ] `robots.txt` is generated and allows all crawlers by default.

## Structured Data

- [ ] `Organization` JSON-LD is present when `brand.name` is defined.
- [ ] `LocalBusiness` JSON-LD is required ONLY when the business has a physical location / in-person service, built with real data (address, hours, phone). Online-only businesses use `Organization` only. For events use `Organization` + `SportsEvent`/`Event`.
- [ ] NEVER placeholder data in JSON-LD (no `123 Main Street`, fake hours, empty `geo`, invented `priceRange`): omit the schema or field instead.
- [ ] JSON-LD is injected in `<head>`, not in `<body>`.
