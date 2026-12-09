// Hero "ink reveal": faint Greek letters emerge from scan noise once on load,
// a nod to detecting ink in the Herculaneum scrolls. Purely decorative.
(() => {
    'use strict';

    const hero = document.getElementById('intro-section');
    const canvas = document.getElementById('ink-canvas');
    if (!hero || !canvas || !canvas.getContext) {
        return;
    }

    // Title of a Philodemus work recovered at Herculaneum, written as
    // continuous capitals like the papyri.
    const TEXT = 'ΦΙΛΟΔΗΜΟΥΠΕΡΙΚΑΚΙΩΝΚΑΙΤΩΝΑΝΤΙΚΕΙΜΕΝΩΝΑΡΕΤΩΝΚΑΙΤΩΝΕΝΟΙΣΕΙΣΙΚΑΙΠΕΡΙΑ';
    const DURATION = 2400;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    let glyphs = [];
    let noiseFrames = [];
    let width = 0;
    let height = 0;
    let ink = '201, 219, 234';

    const rand = (seed => () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    })(20231);

    function layout() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = hero.clientWidth;
        height = hero.clientHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const color = getComputedStyle(hero).getPropertyValue('--color-hero-muted').trim();
        const rgb = color.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
        if (rgb) {
            ink = rgb.slice(1).map(h => parseInt(h, 16)).join(', ');
        }

        // Lay letters out in papyrus-like columns.
        const size = width < 576 ? 15 : 20;
        const lineHeight = size * 1.45;
        const advance = size * 0.82;
        const columnCount = Math.max(2, Math.round(width / 360));
        const gutter = size * 2.5;
        const margin = size * 1.5;
        const columnWidth = (width - margin * 2 - gutter * (columnCount - 1)) / columnCount;
        const perLine = Math.max(4, Math.floor(columnWidth / advance));
        const lines = Math.floor((height - margin * 2) / lineHeight);
        let k = 0;

        glyphs = [];
        for (let c = 0; c < columnCount; c++) {
            const x0 = margin + c * (columnWidth + gutter);
            for (let l = 0; l < lines; l++) {
                const y = margin + (l + 0.8) * lineHeight;
                for (let i = 0; i < perLine; i++, k++) {
                    const ch = TEXT[k % TEXT.length];
                    const visible = rand();
                    if (visible < 0.12) {
                        continue; // lost ink
                    }
                    const x = x0 + i * advance + (rand() - 0.5) * 1.5;
                    glyphs.push({
                        ch,
                        x,
                        y: y + (rand() - 0.5) * 1.5,
                        alpha: 0.05 + visible * 0.11,
                        start: (x / width) * 0.55 + rand() * 0.35
                    });
                }
            }
        }
        ctx.font = `500 ${size}px Georgia, "Times New Roman", serif`;
        ctx.textBaseline = 'alphabetic';

        noiseFrames = [];
        if (!reduceMotion) {
            for (let f = 0; f < 3; f++) {
                noiseFrames.push(makeNoise(Math.ceil(width / 3), Math.ceil(height / 3)));
            }
        }
    }

    function makeNoise(w, h) {
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const octx = off.getContext('2d');
        const img = octx.createImageData(w, h);
        for (let i = 0; i < img.data.length; i += 4) {
            const v = rand() * 255;
            img.data[i] = v;
            img.data[i + 1] = v;
            img.data[i + 2] = v;
            img.data[i + 3] = rand() < 0.5 ? 255 : 0;
        }
        octx.putImageData(img, 0, 0);
        return off;
    }

    function draw(t) {
        ctx.clearRect(0, 0, width, height);

        if (noiseFrames.length && t < 1) {
            ctx.globalAlpha = 0.09 * (1 - t);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(noiseFrames[Math.floor(t * 40) % noiseFrames.length], 0, 0, width, height);
        }

        for (const g of glyphs) {
            const p = Math.min(1, Math.max(0, (t - g.start) / 0.3));
            if (p <= 0) {
                continue;
            }
            const eased = p * p * (3 - 2 * p);
            ctx.globalAlpha = g.alpha * eased;
            ctx.fillStyle = `rgb(${ink})`;
            ctx.fillText(g.ch, g.x, g.y);
        }
        ctx.globalAlpha = 1;
    }

    function play() {
        const started = performance.now();
        const frame = now => {
            const t = Math.min(1.2, Math.max(0, (now - started) / DURATION));
            draw(t);
            if (t < 1.2) {
                requestAnimationFrame(frame);
            }
        };
        requestAnimationFrame(frame);
    }

    layout();
    if (reduceMotion) {
        draw(2);
    } else {
        play();
    }
    canvas.classList.add('is-ready');

    let resizeTimer;
    let lastWidth = width;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (hero.clientWidth === lastWidth) {
                return; // ignore mobile URL-bar height changes
            }
            lastWidth = hero.clientWidth;
            layout();
            draw(2);
        }, 150);
    });
})();
