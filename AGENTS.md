# AGENTS.md

## Project Overview

Personal portfolio website (louschlessinger.com) hosted on GitHub Pages. Static HTML/CSS/JavaScript site showcasing projects and research.

## Tech Stack

- HTML5, CSS3, vanilla JavaScript (latest ECMAScript)
- Bootstrap 5.3.6 CSS only, self-hosted from npm in `assets/vendor/bootstrap/` (trimmed with PurgeCSS); no Bootstrap JavaScript (`main.js` runs the mobile menu)
- Inline SVG icons
- Node.js tooling for linting, tests, content generation, and image optimization

## Commands

- `npm install` — install dependencies
- `npm ci` — reproduce the locked dependency set used by CI
- `npm run lint` — run all linters (HTMLHint + ESLint)
- `npm run lint:html` — HTMLHint only
- `npm run lint:js` — ESLint only
- `npm test` — run navigation and SEO regression tests with `node:test`
- `npm run build` — render project/research cards from JSON into `index.html` and regenerate `llms.txt` and `sitemap.xml` (run after editing `assets/data/*.json`)
- `npm run build:vendor` — write the trimmed Bootstrap CSS into `assets/vendor/bootstrap/` (run after using a Bootstrap class `index.html` did not use before, or after upgrading Bootstrap)
- `npm run build:thumbnails` — write the 360/720px WebP variants of every card thumbnail and the `-view.webp` copies the Enlarge viewer loads (run after adding or regenerating an image, then `npm run build`)
- `npm run build:icons` — regenerate favicons
- `npm run build:social` — generate the 1200×630 social preview image
- `npm run validate:social` — validate the committed social preview dimensions and format
- `node tools/generate-webp.js <image-paths>` — generate WebP variants
- `./tools/subset-font.sh` — rebuild `assets/fonts/inter-latin-wght.woff2` from `tools/fonts/inter-latin-wght.source.woff2`, keeping ASCII, Latin-1 and common punctuation (needs `pip install fonttools brotli`); run it if new copy uses other characters
- `node tools/bench-motion.js [--dir <path>] [--headed] [--throttle 4]` — measure scroll and hero-cursor smoothness (dropped frames, style/layout time); needs `npm i --no-save playwright`. Compare a checkout of `master` against your branch with `--dir`

## Project Structure

- `index.html` — single-page site with Bootstrap layout
- `404.html` — GitHub Pages' page for missing addresses; keep its paths absolute
- `assets/css/main.css` — custom styles with CSS custom properties
- `assets/js/` — `main.js` (mobile menu open/close with Bootstrap's collapse classes, copyright year), `link-clicks.js` (counts clicks on outbound links as GoatCounter events), `navigation-highlight.js`, `image-viewer.js`, `ink-reveal.js` (hero ink layer) and `page-motion.js` (section reveal, model-search tree, footer ping-pong)
- `assets/data/` — `projects.json` and `research.json`, rendered into `index.html` at build time
- `llms.txt` — generated Markdown summary for AI agents (from the JSON data + ProfilePage/Person JSON-LD); do not edit by hand
- `assets/img/` — portfolio images (PNG/JPG with WebP variants)
- `tests/` — `node:test` navigation and SEO regression tests
- `tools/` — content, WebP, social-card generation, and social-card validation scripts
- `.github/workflows/ci.yml` — CI pipeline (lint, tests, generated-content sync, and social validation)

## Conventions

- Commit messages use conventional prefix format: `type: description` (e.g., `ux:`, `code:`, `seo:`, `a11y:`, `perf:`, `security:`, `chore:`, `docs:`)
- ESLint 10.x flat config (`eslint.config.cjs`)
- HTMLHint config (`.htmlhintrc`)
- PRs target `master` branch
- CI uses Node.js 24 and runs install, lint, tests, build-sync (`index.html`, `llms.txt`, `sitemap.xml`, `assets/vendor`), and social-preview validation

## Key Patterns

- Project/research cards rendered from JSON into static HTML at build time (`tools/build-content.js`)
- WebP image optimization with fallback to original formats; card thumbnails ship 360/720px variants with `srcset`/`sizes`; the Enlarge viewer loads a web-sized `-view.webp` (`data-view-src`) while the link still opens the original
- Performance: GoatCounter (`count.js`, about 4 KB, no cookies) loads with `async`, all other scripts use `defer`, and no third-party origin is needed before first paint
- Navigation behavior covered by `node:test` regression tests
- Social sharing uses a generated and validated 1200×630 PNG
- Accessibility: ARIA attributes, prefers-reduced-motion support
- Dark mode via `prefers-color-scheme`
