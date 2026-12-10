#!/usr/bin/env node
/*
 * Self-host Bootstrap from node_modules so the page needs no third-party
 * origin before first paint.
 *
 * - assets/vendor/bootstrap/bootstrap.min.css: Bootstrap's CSS trimmed with
 *   PurgeCSS to the selectors index.html and assets/js actually use (the full
 *   file is ~96% unused here).
 * - assets/vendor/bootstrap/bootstrap.min.js: Bootstrap's JS without Popper;
 *   the site only uses the navbar Collapse plugin.
 *
 * Run `npm run build:vendor` after upgrading Bootstrap or after using a
 * Bootstrap class that index.html did not use before. CI fails if the
 * committed files are out of sync (see ci.yml).
 */
const fs = require('node:fs');
const path = require('node:path');
const { PurgeCSS } = require('purgecss');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'node_modules', 'bootstrap', 'dist');
const OUT = path.join(ROOT, 'assets', 'vendor', 'bootstrap');

// Classes Bootstrap's Collapse plugin adds at runtime, which never appear in
// the HTML source.
const SAFELIST = ['show', 'collapsing', 'collapsed', 'collapse-horizontal'];

function stripSourceMap(code) {
    return code.replace(/\n?(\/\*# sourceMappingURL=.*?\*\/|\/\/# sourceMappingURL=.*)\s*$/, '\n');
}

async function main() {
    fs.mkdirSync(OUT, { recursive: true });
    const version = require(path.join(ROOT, 'node_modules', 'bootstrap', 'package.json')).version;

    const [result] = await new PurgeCSS().purge({
        content: [path.join(ROOT, 'index.html'), path.join(ROOT, 'assets', 'js', '*.js')],
        css: [path.join(DIST, 'css', 'bootstrap.min.css')],
        safelist: SAFELIST,
        keyframes: true,
        fontFace: true
    });
    // Bootstrap's own license banner is kept by PurgeCSS.
    const css = stripSourceMap(result.css).trim() + '\n';
    fs.writeFileSync(path.join(OUT, 'bootstrap.min.css'), css);

    const js = stripSourceMap(fs.readFileSync(path.join(DIST, 'js', 'bootstrap.min.js'), 'utf8')).trimEnd() + '\n';
    fs.writeFileSync(path.join(OUT, 'bootstrap.min.js'), js);

    console.log(`Wrote Bootstrap ${version}: CSS ${css.length} bytes, JS ${js.length} bytes`);
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
