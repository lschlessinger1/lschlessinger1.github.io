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

// The Enlarge viewer fits the image inside a dialog at most 1200 CSS px wide,
// and at most about 800 CSS px tall, so a WebP within 2400x1600 stays sharp
// on 2x screens while avoiding multi-megabyte PNG originals. The original
// stays the link target.
const VIEWER_MAX_WIDTH = 2400;
const VIEWER_MAX_HEIGHT = 1600;

function viewerPath(imgSrc) {
    return /\.(png|jpe?g)$/i.test(imgSrc) ? imgSrc.replace(/\.[a-z]+$/i, '-view.webp') : null;
}

module.exports = { thumbnailSource, VARIANT_WIDTHS, variantPath, VIEWER_MAX_WIDTH, VIEWER_MAX_HEIGHT, viewerPath };
