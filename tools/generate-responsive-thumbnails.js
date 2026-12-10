#!/usr/bin/env node
/*
 * Write small WebP variants of every card thumbnail so the browser can pick
 * one that fits the slot instead of downloading a full-size figure:
 *
 *   <thumbnail>-360.webp  for compact rows (176 CSS px wide, so 352 px at 2x)
 *   <thumbnail>-720.webp  for featured cards and phones
 *
 * The source is the item's thumbnailSrc, or its imgSrc (preferring the WebP
 * sibling) when it has no thumbnail. Variants never upscale. SVGs are skipped.
 * tools/build-content.js adds the variants to each <picture> as a srcset.
 *
 * Run `node tools/generate-responsive-thumbnails.js` after adding or
 * regenerating a thumbnail, then `npm run build`.
 */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { thumbnailSource, VARIANT_WIDTHS, variantPath } = require('./responsive-images');

const ROOT = path.resolve(__dirname, '..');

async function main() {
    const items = ['projects', 'research'].flatMap(name =>
        JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', `${name}.json`), 'utf8')));
    const sources = [...new Set(items.map(item => thumbnailSource(item, ROOT)).filter(Boolean))];
    for (const source of sources) {
        for (const width of VARIANT_WIDTHS) {
            const out = variantPath(source, width);
            await sharp(path.join(ROOT, source))
                .resize({ width, withoutEnlargement: true })
                .webp({ quality: 80, effort: 6 })
                .toFile(path.join(ROOT, out));
            console.log(`Generated ${out} (${fs.statSync(path.join(ROOT, out)).size} bytes)`);
        }
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
