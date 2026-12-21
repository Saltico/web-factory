# Template Contract

This document defines the requirements that the versioned Astro template (configured in `harness/config/template.json`) must satisfy. The harness agents assume these conventions; if the template does not comply, the pipeline will fail or produce incorrect output.

## Required structure

```
<template-root>/
├── package.json              # Astro + Tailwind + Keystatic deps
├── astro.config.mjs          # Static output, i18n routing, optional Keystatic
├── tsconfig.json
├── keystatic.config.ts       # Keystatic CMS config (defineConfig API)
├── cms/                      # Dual-file pattern for content collections
│   ├── postsKeystatic.ts     # Keystatic schema for posts
│   ├── postsAstro.ts         # Astro content collection schema for posts
│   ├── pagesKeystatic.ts     # Keystatic schema for pages
│   └── pagesAstro.ts         # Astro content collection schema for pages
├── src/
│   ├── assets/
│   │   ├── fonts/            # Self-hosted woff2 (subset latin) + OFL-*.txt licenses
│   │   └── img/              # Images optimized by astro:assets (max 2560 px wide)
│   ├── components/
│   │   ├── seo/
│   │   │   └── SEO.astro     # INMUTABLE: unified SEO component (no MetaTags.astro)
│   │   └── ui/
│   │       └── Img.astro     # Responsive image (getImage → <picture> avif+webp)
│   ├── layouts/
│   │   └── BaseLayout.astro  # Base layout with SEO, skip-link, header, footer
│   ├── pages/
│   │   └── [...].astro       # Template demo pages (overwritten by builder)
│   ├── data/
│   │   └── site.ts           # Site data with env var fallbacks
│   ├── lib/
│   │   ├── images.ts         # Resolves '/img/x.avif' → ImageMetadata in src/assets/img
│   │   └── seo.ts            # JSON-LD builders (Organization, WebSite; LocalBusiness opt-in)
│   └── styles/
│       ├── base.css           # Global styles
│       └── tokens.css         # Tailwind v4 theme tokens
├── public/                   # Only what is not optimized: favicon, logo (JSON-LD), og image, robots
│   ├── favicon.svg
│   ├── logo.png
│   ├── img/og-default.jpg    # Default OG image: JPG 1200x630, < 200 kB
│   └── robots.txt
├── .github/workflows/        # (if present) GitHub Pages deploy with build cache
└── .env.example              # Template env vars documented
```

## SEO.astro component (INMUTABLE)

The agents must NEVER alter `SEO.astro`. It accepts the following props:

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `title` | string | yes | Page title |
| `description` | string | yes | Meta description |
| `canonical` | string | yes | Canonical URL (built from `site.domain` + route) |
| `ogImage` | string | no | OG image URL (falls back to `/img/og-default.jpg`, JPG 1200x630; never AVIF/WebP) |
| `ogType` | string | no | OG type (default: `website`) |
| `twitterCard` | string | no | Twitter card type (default: `summary_large_image`) |
| `hreflang` | Record<string, string> | no | Hreflang map for i18n |
| `noindex` | boolean | no | Adds `noindex` robots meta |
| `robots` | string | no | Custom robots meta content |
| `jsonLd` | object \| object[] | no | JSON-LD schema(s) to inject |
| `lang` | string | no | HTML lang attribute (default: `es`) |

The component MUST:
- Generate `<title>`, `<meta name="description">`, `<meta name="robots">`
- Generate `<link rel="canonical">`
- Generate `og:title`, `og:description`, `og:image`, `og:type`, `og:url`
- Generate `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`
- Generate `hreflang` alternate links when provided
- `hreflang="x-default"` ALWAYS points to the default-locale version of the page (unprefixed route, e.g. `/en/x` -> `/x`), never to the current page's canonical. With i18n disabled it equals the canonical
- Inject JSON-LD schemas via `<script type="application/ld+json">`

## BaseLayout.astro

The base layout MUST:
- Set `<html lang>` from `site.language` or `lang` prop (default: `es`)
- Include a skip-to-content link (`SkipLink.astro`) as the first focusable element in `<body>`
- Include `SEO.astro` in `<head>` (not `MetaTags.astro` directly)
- Include GTM snippet when `PUBLIC_GTM_ID` env var is present (in `<head>`, exactly once)
- Include GA4 snippet when `PUBLIC_GA4_ID` env var is present AND `PUBLIC_GTM_ID` is absent (in `<head>`, exactly once). GTM has priority: if `PUBLIC_GTM_ID` exists, direct GA4 is not injected; direct GA4 only without GTM
- Include Consent Mode v2 defaults inline in `<head>`, before GTM/GA4, ONLY when `PUBLIC_GTM_ID` or `PUBLIC_GA4_ID` is set. This is the single place the `default` lives (see Consent banner)
- Inject `Organization` and `WebSite` JSON-LD on every page via seo.ts
- Do NOT inject `LocalBusiness` by default (opt-in, only for businesses with a physical location, with real data)
- Load contact data from env vars (`PUBLIC_CONTACT_EMAIL`, `PUBLIC_CONTACT_PHONE`, `PUBLIC_MAPS_EMBED_URL`) with fallbacks
- Default `ogImage` = absolute `/img/og-default.jpg`; when the default is used, emit `og:image:width` (1200), `og:image:height` (630) and `og:image:type` (`image/jpeg`)
- Fonts self-hosted in `src/assets/fonts` (woff2, subset latin, only the weights the CSS uses), declared with `@font-face` + `font-display: swap` (relative paths, no `public/`), and preloaded via `?url` import (`crossorigin`, max 2 critical fonts). NO Google Fonts or other external font origin. Keep OFL license files
- Include anti-FOUC theme script for dark mode

## Consent banner (ConsentBanner.astro)

Located at `src/components/analytics/ConsentBanner.astro`. Contract:
- Rendered by `BaseLayout.astro` only when `PUBLIC_GTM_ID` or `PUBLIC_GA4_ID` is set. With no IDs: no banner, no consent default, no preferences button.
- NO dedicated cookies page and NO link to one. The banner itself explains briefly what is stored (analytics cookies, e.g. Google Analytics via GTM), why (aggregate visit measurement, site improvement), that ads are not used unless the project says so, and that declining does not affect browsing.
- Props (Spanish neutral defaults): `title?`, `message`, `accept`, `decline`, plus `statusAccepted`, `statusDeclined`, `closeLabel`, `grantAds` (default `false`).
- Consent Mode v2, 4 signals: `ad_storage`, `ad_user_data`, `ad_personalization`, `analytics_storage`. All `denied` by default. Accept grants `analytics_storage`; ad signals stay `denied` unless `grantAds` is true. Decline/changing from accepted to declined issues an `update` to `denied`.
- The `default` lives ONLY in the inline `<head>` script of `BaseLayout.astro` (before GTM/GA4). The component only reads the stored preference (`localStorage['consent-preference']`) and issues `update`.
- Reopening: any element with `data-consent-open` and `window.openConsentPreferences()`. On reopen the banner shows the current choice and lets the user change it; focus moves to the first button; Escape/close button dismisses it.
- `Footer.astro` renders a "Preferencias de cookies" `<button type="button" data-consent-open>` (props `showConsentPreferences`, `consentPreferencesLabel`), only when analytics is configured.
- Accessibility: `role="dialog"` with label, `aria-live`, keyboard operable, safe when the banner is absent.

## Feature flags (dark mode + i18n)

The template ships with these features available. The builder REMOVES them when the spec flags are off:

- **Dark mode toggle**: `ThemeToggle.astro` component with `data-theme` attribute and CSS variables. The builder removes when `features.dark_mode === false`.
- **Language switcher**: `LanguageSwitcher.astro` component that reads locale routes and links between them. The builder removes when `features.i18n.enabled === false`.

The template must clearly isolate these features in dedicated files/components so the builder can cleanly remove them.

## Environment variables

The template MUST read client-specific data from env vars, never hardcoded. Required env vars:

| Variable | Source | Description |
|----------|--------|-------------|
| `PUBLIC_SITE_URL` | `site.domain` | Production domain for canonical URLs and sitemap |
| `PUBLIC_SITE_LANG` | `site.language` | ISO 639-1 language code (default: `es`) |
| `PUBLIC_GTM_ID` | `features.gtm_id` | Google Tag Manager container ID |
| `PUBLIC_GA4_ID` | `features.ga4_id` | Google Analytics 4 measurement ID |
| `PUBLIC_CONTACT_EMAIL` | `site.contact.email` | Contact email for mailto links |
| `PUBLIC_CONTACT_PHONE` | `site.contact.phone` | Contact phone for tel links |
| `PUBLIC_MAPS_EMBED_URL` | `site.contact.mapsEmbedUrl` | Google Maps iframe embed URL |
| `PUBLIC_FORM_ACTION` | — | External form endpoint (Formspree, Getform, etc.) |
| `PUBLIC_I18N_LOCALES` | `features.i18n.locales` | Comma-separated locale codes for i18n routing |
| `ASTRO_ENABLE_KEYSTATIC` | Fase 2 flag | `true` for dev with CMS, `false` for static builds |

## JSON-LD schemas (seo.ts)

The template MUST provide these schema builders in `src/lib/seo.ts`:

| Schema | When injected | Required fields |
|--------|---------------|-----------------|
| `Organization` | Always (when `brand.name` exists) | name, url, logo, contactPoint |
| `WebSite` | Always | name, url |
| `LocalBusiness` | Opt-in, only for businesses with a physical location / in-person service, with REAL data; never by default | name, url, address (builder returns `null` without real name/address; no placeholder defaults) |
| `BreadcrumbList` | When breadcrumbs provided | itemListElement[] |
| `Article` / `BlogPosting` | For blog posts | headline, description, url, datePublished, author |

Rules: no filler data in any builder (no `123 Main Street`, `Mo-Fr 09:00-18:00`, empty `geo`, invented `priceRange`). Events use `Organization` + `SportsEvent`/`Event`; online-only businesses use `Organization`. The site name (`og:site_name`, JSON-LD, header) comes from config/env (`PUBLIC_SITE_NAME`), never a hardcoded template name.

## Contact form

The template MUST include a contact page (`src/pages/contact.astro`) with:
- A form that posts to `PUBLIC_FORM_ACTION` (external service) when configured
- Fallback to `mailto:PUBLIC_CONTACT_EMAIL` when no endpoint is set
- Contact info sidebar showing email, phone, address, and map embed
- Client-side success message handling

## Keystatic CMS integration (Fase 2)

The template MUST support the dual-file pattern:
- `cms/{name}Keystatic.ts` — Keystatic schema (using `@keystatic/core` fields)
- `cms/{name}Astro.ts` — Astro content collection schema (using `astro/zod`)
- `keystatic.config.ts` — uses `defineConfig` API with `@keystatic/core`
- `src/content/config.ts` — imports from `cms/*Astro.ts`
- `@keystatic/astro` integration conditionally loaded in `astro.config.mjs` when `ASTRO_ENABLE_KEYSTATIC=true`

Required dependencies: `@keystatic/core`, `@keystatic/astro`, `react`, `react-dom`.

## Images

- Content and design images live in `src/assets/img/` (max 2560 px wide). `public/` keeps only `favicon.svg`, `logo.png` (JSON-LD) and `img/og-default.jpg`.
- `src/components/ui/Img.astro` is the only way to render them: `getImage()` → `<picture>` with avif + webp, `srcset` (480/768/1024/1440/1920, capped at the original width), `sizes` prop (default `100vw`), explicit `width`/`height`, `decoding="async"`. Accepts `ImageMetadata` or a `'/img/x.avif'` path resolved by `src/lib/images.ts` (`import.meta.glob`); falls back to a plain `<img>` for external/public URLs. The ImageMetadata `clone` is used so Astro does not keep unoptimized originals.
- Loading: `priority` prop (eager + `fetchpriority="high"`) only for the LCP image of each page; everything else lazy. `HeroSection` uses it for its background image.
- Section/hero backgrounds are an absolutely positioned `<Img class>` with `object-fit: cover`. NO CSS `background: url()` for large images and NO `background-attachment: fixed`.
- Keystatic image fields: `fields.image({ directory: 'src/assets/img', publicPath: <relative path from the JSON to src/assets/img> })` and, in the Astro schema, `({ image }) => z.object({ src: image() })`. See the `keystatic-astro` skill.
- The template ships no dummy photos; the builder adds the demo images to `src/assets/img`.
- An `astro:build:done` integration prunes unreferenced originals from `dist/_astro` (Astro 5 workaround).

## Modules registry and component catalog

Optional features (booking, later shop and section blocks) are NOT branches: they are **modules** in the same repo, outside `src/`, so a site that does not use them gets no code.

- `registry.json` (repo root) follows the shadcn registry format (`$schema: https://ui.shadcn.com/schema/registry.json`). Each item: `name` (module id), `type: "registry:block"`, `title`, `description`, `files[]` (`path` in the repo → `target` in the client project), optional `dependencies` (npm), `registryDependencies` (other module ids), `envVars`, and `meta` (`modes`, `liveRequiresEnv`, `variants`, `rubros`, `usage`, `notes`).
- Module sources live in `modules/<id>/`. Every module MUST:
  - be Astro-native (no React/framework islands) and use the template tokens (`--color-*`, `--font-*`, `--spacing-*`, `--radius-*`);
  - offer a **preview** mode that works with no backend (static demos on GitHub Pages) and says it is a demo;
  - never render an empty block: if its live env vars are missing it renders nothing (or preview when asked);
  - work under a sub-path (`base`): no root-absolute URLs to external services hardcoded, no `localhost`.
- `src/pages/catalogo.astro` renders every UI component with its variants and every module in preview mode, for review (`npm run dev` → `/catalogo`). It is `noindex` and excluded from the sitemap.
- `clone-template.mjs` deletes `src/pages/catalogo.astro`, `modules/` and `registry.json` from client projects; `add-module.mjs` installs only the modules the spec lists (`features.modules`) and records them in `modules.lock.json`.

## Build configuration

- `astro.config.mjs`: `output: 'static'`
- Sitemap via `@astrojs/sitemap` (generated from pages)
- `robots.txt` in `public/` allowing all crawlers, excluding `/keystatic/`
- `trailingSlash: 'never'`
- `build.inlineStylesheets: 'auto'`: ONE external hashed stylesheet (`/_astro/*.css`), cacheable and immutable, instead of repeating CSS in every HTML. Not `'always'`. With `vite.build.assetsInlineLimit: 8192` the small page-specific CSS is inlined so each page loads exactly one external sheet.
- `prefetch: { prefetchAll: true, defaultStrategy: 'hover' }`
- `build.format` per target: `'file'` (`ruta.html`) for the static target (GitHub Pages serves `/ruta` with 200, no 301); `'directory'` for the `node` target (the `@astrojs/node` static handler does not resolve `ruta.html`). A template without a target selector uses the default `'directory'`.
- With `'file'` + i18n: an `astro:build:done` integration copies `<locale>.html` → `<locale>/index.html` so `/en` and `/en/` always serve content (not needed with `'directory'`).
- Integration pruning unreferenced image originals from `dist/_astro` (comment: Astro 5 patch).
- CI (GitHub Pages workflow, if any): `actions/cache` of `node_modules/.astro` keyed by `hashFiles('src/assets/**', 'package-lock.json')` (image optimization is the slowest build step).
- i18n routing configurable via `PUBLIC_I18N_LOCALES` env var
- `base` and `site` configurable for GitHub Pages deployment

## Validation checklist

Before publishing a new version of the template repo, verify:

- [ ] All required files exist (see structure above)
- [ ] `registry.json` lists every folder in `modules/`, every `files[].path` exists, and `/catalogo` shows each module in preview mode without console errors
- [ ] `SEO.astro` accepts the documented props and is immutable
- [ ] `hreflang="x-default"` points to the default-locale version of the page
- [ ] `BaseLayout.astro` uses `SEO.astro`; `MetaTags.astro` does not exist in the template (no unused duplicates)
- [ ] Fonts self-hosted in `src/assets/fonts` with `@font-face` (`font-display: swap`) and `?url` preload (max 2); OFL licenses kept; 0 `fonts.googleapis.com`/`fonts.gstatic.com` in built HTML
- [ ] `astro.config.mjs` has `build.inlineStylesheets: 'auto'` (built HTML: exactly 1 external hashed `<link rel="stylesheet">`), `prefetch` (hover) and `build.format` per target (or default `'directory'` without a selector)
- [ ] `Img.astro` + `src/lib/images.ts` + `src/assets/img/` exist; built HTML images have `srcset`/`sizes` (avif + webp), only the LCP image is eager + `fetchpriority="high"`, 0 `background-attachment: fixed`, no unreferenced originals in `dist/_astro`
- [ ] Workflow (if any) caches `node_modules/.astro`; README documents images (max 2560 px, `Img`, `sizes`), performance and build cache
- [ ] `public/img/og-default.jpg` exists (JPG 1200x630, < 200 kB) and is the default og:image (absolute URL) with `og:image:width/height/type`; never AVIF/WebP
- [ ] No leftover "Astro Template" (og:site_name, header, JSON-LD) or filler data (`123 Main Street`, fake hours) in the built HTML
- [ ] `<html lang>` is dynamic from `siteLanguage` or prop
- [ ] Dark mode toggle (`ThemeToggle.astro`) is isolated and removable
- [ ] Language switcher (`LanguageSwitcher.astro`) is isolated and removable
- [ ] All env vars are read from `import.meta.env` with fallbacks
- [ ] Contact data reads from `PUBLIC_CONTACT_*` env vars
- [ ] GTM snippet conditional on `PUBLIC_GTM_ID`
- [ ] GA4 snippet conditional on `PUBLIC_GA4_ID` and only when `PUBLIC_GTM_ID` is absent (GTM has priority: if `PUBLIC_GTM_ID` exists, no direct GA4; direct GA4 only without GTM)
- [ ] Consent Mode defaults (4 signals denied) inline in `<head>` before analytics, only when GTM/GA4 is configured
- [ ] `ConsentBanner.astro` renders only with `PUBLIC_GTM_ID`/`PUBLIC_GA4_ID`; no cookies page and no link to one
- [ ] Consent `default` exists ONLY in `BaseLayout` head (not duplicated in the component)
- [ ] Banner exposes `data-consent-open` and `window.openConsentPreferences()`; footer has the "Preferencias de cookies" button only with analytics
- [ ] Ad signals stay `denied` on accept unless `grantAds` is set
- [ ] `npm run build` succeeds with zero errors
- [ ] Sitemap is generated
- [ ] `robots.txt` exists and excludes `/keystatic/`
- [ ] `favicon.svg` exists in `public/`
- [ ] JSON-LD schemas: Organization, WebSite available in `seo.ts`; `localBusinessSchema` is opt-in, has no placeholder defaults, is not injected by default and returns `null` without real data
- [ ] Skip-to-content link is the first focusable element in `<body>`
- [ ] Keystatic deps in `package.json`
- [ ] `keystatic.config.ts` uses `defineConfig` API
- [ ] `cms/` directory has dual-file pattern for posts and pages
- [ ] Contact form uses `PUBLIC_FORM_ACTION` or `mailto:` fallback
- [ ] No hardcoded client data in the template
- [ ] No `@astrojs/node` adapter (static only)
- [ ] No `nodemailer` dependency (static only)
