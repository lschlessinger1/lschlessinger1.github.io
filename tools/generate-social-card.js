#!/usr/bin/env node

const path = require('path');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const SCROLL = path.join(ROOT, 'assets', 'img', 'scroll.webp');
const OUTPUT = path.join(ROOT, 'assets', 'img', 'social-card.png');

// The card echoes the site's hero: navy ground, faint ink fragments, and the
// Vesuvius scroll caught mid-scan, with the detected ink revealed behind the
// scan line and the right side still unread.
async function main() {
    const W = 422;
    const H = 232;
    const SCAN = 0.62;
    const mask = Buffer.from(`<svg width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="14" fill="#fff"/></svg>`);
    const unread = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="beam" x1="0" x2="1">
            <stop offset="0" stop-color="#f2c230" stop-opacity="0"/>
            <stop offset=".75" stop-color="#f2c230" stop-opacity=".12"/>
            <stop offset=".97" stop-color="#ffd666" stop-opacity=".55"/>
            <stop offset="1" stop-color="#fff0c8" stop-opacity=".9"/>
        </linearGradient></defs>
        <rect x="${W * SCAN}" width="${W * (1 - SCAN)}" height="${H}" fill="#080808" fill-opacity=".9"/>
        <rect x="${W * SCAN - 80}" width="80" height="${H}" fill="url(#beam)"/>
    </svg>`);
    const scrollPreview = await sharp(SCROLL)
        .resize(W, H, { fit: 'cover', position: 'centre' })
        .composite([{ input: unread }, { input: mask, blend: 'dest-in' }])
        .png()
        .toBuffer();

    const sup = (base, exp) => `${base}<tspan dy="-14" font-size="70%">${exp}</tspan><tspan dy="14"></tspan>`;
    const fragments = [
        [70, 70, 'serif', 26, `${sup('e', 'iπ')} + 1 = 0`],
        [470, 58, 'serif', 24, 'δS = 0'],
        [1010, 62, 'caps', 20, 'ΦΙΛΟΔΗΜΟΥ'],
        [760, 118, 'serif', 24, `ζ(s) = Σ ${sup('n', '−s')}`],
        [990, 575, 'serif', 24, 'Δx Δp ≥ ℏ/2'],
        [640, 585, 'caps', 20, 'SPQR'],
        [330, 598, 'mono', 18, 'λx.x'],
        [1080, 330, 'mono', 17, '1. e4 c5']
    ].map(([x, y, kind, size, text]) => {
        const family = kind === 'mono' ? 'DejaVu Sans Mono, monospace' : 'Georgia, DejaVu Serif, serif';
        const spacing = kind === 'caps' ? ' letter-spacing="4"' : '';
        const style = kind === 'serif' ? ' font-style="italic"' : '';
        return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}"${spacing}${style}>${text}</text>`;
    }).join('');

    const svg = `
        <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <radialGradient id="glow" cx="0.3" cy="0.45" r="0.75">
                    <stop offset="0" stop-color="#1c3c62"/>
                    <stop offset="1" stop-color="#0f2742"/>
                </radialGradient>
            </defs>
            <rect width="1200" height="630" fill="url(#glow)"/>
            <g fill="#c9dbea" fill-opacity="0.2">${fragments}</g>
            <g fill="none" stroke="#c9dbea" stroke-opacity="0.2" stroke-width="2" stroke-linecap="round">
                <rect x="70" y="520" width="56" height="56"/><path d="M106 520V576M70 556H126M88 556V576"/>
                <path d="M520 110Q560 70 600 104" stroke-dasharray="2 7"/>
            </g>
            <rect x="71" y="521" width="35" height="35" fill="#d62f2f" fill-opacity="0.25"/>
            <circle cx="602" cy="106" r="5" fill="#f28c28" fill-opacity="0.5"/>

            <text x="75" y="252" fill="#ffffff" font-family="Inter, sans-serif" font-size="88" font-weight="800" letter-spacing="-2.5">Lou</text>
            <text x="72" y="346" fill="#ffffff" font-family="Inter, sans-serif" font-size="88" font-weight="800" letter-spacing="-2.5">Schlessinger</text>
            <text x="78" y="412" fill="#c9dbea" font-family="Inter, sans-serif" font-size="27">Machine Learning Engineer &amp; Researcher</text>
            <rect x="78" y="448" width="64" height="4" rx="2" fill="#f2c230"/>
            <text x="78" y="490" fill="#c9dbea" font-family="Inter, sans-serif" font-size="21" font-weight="600">Runner-up · 2023 Vesuvius Challenge Grand Prize</text>

            <rect x="716" y="160" width="450" height="344" rx="22" fill="#060f1c" fill-opacity="0.85" stroke="#ffffff" stroke-opacity="0.14"/>
            <text x="730" y="200" fill="#9fb8cc" font-family="Inter, sans-serif" font-size="14" font-weight="700" letter-spacing="2.2">INK DETECTION · HERCULANEUM PAPYRI</text>
            <text x="730" y="484" fill="#9fb8cc" font-family="Inter, sans-serif" font-size="17">louschlessinger.com</text>
        </svg>`;

    await sharp(Buffer.from(svg))
        .composite([{ input: scrollPreview, left: 730, top: 218 }])
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toFile(OUTPUT);

    console.log(`Generated ${path.relative(ROOT, OUTPUT)} (1200x630)`);
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
