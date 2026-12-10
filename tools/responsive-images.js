// Shared naming for the responsive thumbnail variants written by
// generate-responsive-thumbnails.js and referenced by build-content.js.
const fs = require('node:fs');
const path = require('node:path');

const VARIANT_WIDTHS = [360, 720];

// The image a card displays: its thumbnail, or the original (preferring the
// WebP sibling). Returns null for SVGs, which need no raster variants.
function thumbnailSource(item, root) {
    const src = item.thumbnailSrc || item.imgSrc;
    if (/\.svg$/i.test(src)) return null;
    const webp = src.replace(/\.(png|jpe?g)$/i, '.webp');
    return fs.existsSync(path.join(root, webp)) ? webp : src;
}

function variantPath(source, width) {
    return source.replace(/\.[a-z]+$/i, `-${width}.webp`);
}

module.exports = { thumbnailSource, VARIANT_WIDTHS, variantPath };
