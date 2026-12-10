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
 * It also writes <original>-view.webp for the Enlarge viewer: the original
 * PNG/JPG scaled to fit within 2400x1600. It is kept only when
 * it is smaller than the original; build-content.js then points the viewer
 * at it while the link itself still opens the original.
 *
 * Run `npm run build:thumbnails` after adding or
 * regenerating a thumbnail, then `npm run build`.
 */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { thumbnailSource, VARIANT_WIDTHS, variantPath, VIEWER_MAX_WIDTH, VIEWER_MAX_HEIGHT, viewerPath } = require('./responsive-images');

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
    for (const imgSrc of [...new Set(items.map(item => item.imgSrc))]) {
        const out = viewerPath(imgSrc);
        if (!out) continue;
        const original = path.join(ROOT, imgSrc);
        const target = path.join(ROOT, out);
        await sharp(original, { limitInputPixels: false })
            .resize({ width: VIEWER_MAX_WIDTH, height: VIEWER_MAX_HEIGHT, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 85, effort: 6 })
            .toFile(target);
        const [before, after] = [fs.statSync(original).size, fs.statSync(target).size];
        if (after >= before * 0.8) {
            fs.rmSync(target);
            console.log(`Skipped ${out}: ${after} bytes is not much smaller than ${before}`);
        } else {
            console.log(`Generated ${out} (${after} bytes, original ${before})`);
        }
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
