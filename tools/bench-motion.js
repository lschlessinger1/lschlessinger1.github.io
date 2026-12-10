#!/usr/bin/env node
/*
 * Measure how smoothly the page scrolls and follows the cursor.
 *
 *   npm i --no-save playwright
 *   node tools/bench-motion.js [--dir .] [--runs 5] [--throttle 4] [--headed] [--chrome] [--css "<extra css>"]
 *
 * Serves --dir (default: the repo root) on a local port, opens it at
 * 1440x900 @2x, warms the page up (loads every lazy image, lets the reveals
 * finish), then runs two scenarios and prints the median of --runs runs:
 *
 *   scroll: 60 wheel ticks down and 60 back up, with the cursor over the cards
 *   hover:  150 cursor moves across the hero
 *
 * For each it reports frames painted, dropped 60 Hz frames, frames slower
 * than 33 ms, and main-thread time in script, layout and style recalculation.
 * --headed runs a visible window so the GPU is used (headless Chromium
 * rasterizes in software); --chrome uses the installed Google Chrome instead
 * of Playwright's Chromium; --throttle slows the CPU (1 = none); --css injects
 * extra CSS, e.g. to A/B a single rule.
 */
/* global window, document, requestAnimationFrame, cancelAnimationFrame -- page.evaluate callbacks run in the browser */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const opt = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i === -1 ? fallback : args[i + 1];
};
const flag = name => args.includes(`--${name}`);
const DIR = path.resolve(opt('dir', path.join(__dirname, '..')));
const RUNS = Number(opt('runs', 5));
const THROTTLE = Number(opt('throttle', 4));
const CSS = opt('css', '');

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.ico': 'image/x-icon' };

function serve() {
    const server = http.createServer((req, res) => {
        const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        let file = path.join(DIR, url.endsWith('/') ? `${url}index.html` : url);
        if (!file.startsWith(DIR) || !fs.existsSync(file)) {
            res.writeHead(404).end();
            return;
        }
        if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function main() {
    const { chromium } = require('playwright');
    const server = await serve();
    const url = `http://127.0.0.1:${server.address().port}/`;
    const browser = await chromium.launch({ headless: !flag('headed'), channel: flag('chrome') ? 'chrome' : undefined });
    const results = { scroll: [], hover: [] };
    for (let run = 0; run < RUNS; run++) {
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
        const page = await context.newPage();
        // Analytics would add network noise; the page queues gtag calls without it.
        await page.route(/googletagmanager|google-analytics|analytics\.google/, route => route.abort());
        const cdp = await context.newCDPSession(page);
        await page.goto(url, { waitUntil: 'networkidle' });
        if (CSS) await page.addStyleTag({ content: CSS });
        await page.waitForTimeout(4000);
        await page.evaluate(async () => {
            for (let y = 0; y < document.body.scrollHeight; y += 300) {
                window.scrollTo(0, y);
                await new Promise(resolve => setTimeout(resolve, 50));
            }
            window.scrollTo(0, 0);
        });
        await page.waitForTimeout(3500);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
        await cdp.send('Performance.enable');
        const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
        const measure = async (name, action) => {
            const before = await metrics();
            await page.evaluate(() => {
                window.__frames = [];
                let last = performance.now();
                const tick = now => {
                    window.__frames.push(now - last);
                    last = now;
                    window.__raf = requestAnimationFrame(tick);
                };
                window.__raf = requestAnimationFrame(tick);
            });
            await action();
            const frames = await page.evaluate(() => {
                cancelAnimationFrame(window.__raf);
                return window.__frames.slice(1);
            });
            const after = await metrics();
            const ms = key => Math.round((after[key] - before[key]) * 1000);
            results[name].push({
                frames: frames.length,
                dropped: frames.reduce((sum, f) => sum + Math.max(0, Math.round(f / 16.67) - 1), 0),
                slow: frames.filter(f => f > 33.4).length,
                script: ms('ScriptDuration'),
                layout: ms('LayoutDuration'),
                style: ms('RecalcStyleDuration')
            });
        };
        await page.mouse.move(700, 300);
        await measure('scroll', async () => {
            for (const dy of [120, -120]) {
                for (let i = 0; i < 60; i++) {
                    await page.mouse.wheel(0, dy);
                    await page.waitForTimeout(16);
                }
            }
        });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(500);
        await measure('hover', async () => {
            for (let i = 0; i < 150; i++) {
                await page.mouse.move(100 + (i * 37) % 1240, 120 + (i * 53) % 400);
                await page.waitForTimeout(16);
            }
        });
        await context.close();
    }
    await browser.close();
    server.close();
    const median = (list, key) => list.map(r => r[key]).sort((a, b) => a - b)[Math.floor(list.length / 2)];
    console.log(`dir=${DIR} runs=${RUNS} throttle=${THROTTLE}x ${flag('headed') ? 'headed' : 'headless'}${flag('chrome') ? ' chrome' : ''}${CSS ? ` css="${CSS}"` : ''}`);
    for (const name of ['scroll', 'hover']) {
        const r = results[name];
        console.log(`${name.padEnd(6)} frames=${median(r, 'frames')} dropped=${median(r, 'dropped')} slow>33ms=${median(r, 'slow')} script=${median(r, 'script')}ms layout=${median(r, 'layout')}ms style=${median(r, 'style')}ms`);
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
