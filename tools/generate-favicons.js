#!/usr/bin/env node
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

const ICONS = path.resolve(__dirname, '../assets/ico');

// favicon.svg is the master: modern browsers load it directly and every
// raster icon below is rendered from it.
async function render(svg, size) {
    return sharp(Buffer.from(svg), { density: 72 * size / 64 * 4 })
        .resize(size, size)
        .png({ palette: true, quality: 100, compressionLevel: 9, effort: 10 })
        .toBuffer();
}

async function main() {
    const svg = await fs.readFile(path.join(ICONS, 'favicon.svg'), 'utf8');
    // iOS rounds the corners itself, so the touch icon fills the square.
    const square = svg.replace(/ rx="[\d.]+"/, '');

    const pngs = new Map();
    for (const size of [16, 32, 48]) pngs.set(size, await render(svg, size));
    await fs.writeFile(path.join(ICONS, 'favicon-16x16.png'), pngs.get(16));
    await fs.writeFile(path.join(ICONS, 'favicon-32x32.png'), pngs.get(32));
    await fs.writeFile(path.join(ICONS, 'apple-touch-icon.png'), await render(square, 180));
    for (const size of [192, 512]) {
        await fs.writeFile(path.join(ICONS, `android-chrome-${size}x${size}.png`), await render(svg, size));
    }

    // ICO directory followed by PNG frames, supported by modern icon readers.
    const sizes = [16, 32, 48];
    const directory = Buffer.alloc(6 + sizes.length * 16);
    directory.writeUInt16LE(1, 2); // Icon, not cursor.
    directory.writeUInt16LE(sizes.length, 4);
    let offset = directory.length;
    for (const [index, size] of sizes.entries()) {
        const entry = 6 + index * 16;
        directory[entry] = directory[entry + 1] = size;
        directory.writeUInt16LE(1, entry + 4);
        directory.writeUInt16LE(32, entry + 6);
        directory.writeUInt32LE(pngs.get(size).length, entry + 8);
        directory.writeUInt32LE(offset, entry + 12);
        offset += pngs.get(size).length;
    }
    await fs.writeFile(path.join(ICONS, 'favicon.ico'), Buffer.concat([
        directory, ...sizes.map(size => pngs.get(size))
    ]));
    console.log('Generated favicon.ico, PNG favicons, touch icon, and manifest icons from favicon.svg.');
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
