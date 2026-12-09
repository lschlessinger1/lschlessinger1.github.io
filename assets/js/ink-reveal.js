// Hero "ink reveal": a sparse scatter of equations and papyrus fragments
// emerges faintly from scan noise once on load. A nod to the Vesuvius
// ink-detection work and to math, physics and computer science. Decorative.
(() => {
    'use strict';

    const hero = document.getElementById('intro-section');
    const canvas = document.getElementById('ink-canvas');
    if (!hero || !canvas || !canvas.getContext) {
        return;
    }

    // [text, style]: g = Greek papyrus capitals, m = math/physics, c = code.
    // Each nods to a book or idea Lou loves: Herculaneum papyri, Gödel,
    // Escher, Bach, Feynman, Hardy and Ramanujan, Riemann, Pearl, GPs ...
    const FRAGMENTS = [
        ['ΦΙΛΟΔΗΜΟΥ', 'g'], ['ΠΕΡΙ ΚΑΚΙΩΝ', 'g'], ['ΚΑΙ ΤΩΝ ΑΝΤΙΚΕΙΜΕΝΩΝ', 'g'],
        ['MI → MIU → MU ?', 'c'],
        ['G ↔ ¬Prov(⌜G⌝)', 'm'],
        ['1729 = 1³ + 12³ = 9³ + 10³', 'm'],
        ['ζ(s) = Σ 1/nˢ', 'm'],
        ['e^(iπ) + 1 = 0', 'm'],
        ['Σ 1/n² = π²/6', 'm'],
        ['χ = V − E + F', 'm'],
        ['δS = 0', 'm'],
        ['iℏ ∂ψ/∂t = Ĥψ', 'm'],
        ['∫ e^(iS/ℏ) 𝒟x', 'm'],
        ['E = mc²', 'm'],
        ['Δx Δp ≥ ℏ/2', 'm'],
        ['S = A/4', 'm'],
        ['B ∝ M³ᐟ⁴', 'm'],
        ['xₙ₊₁ = r xₙ(1 − xₙ)', 'm'],
        ['f ~ GP(m, k)', 'c'],
        ['P(y | do(x))', 'c'],
        ['θ ← θ − η∇L', 'c'],
        ['softmax(QKᵀ/√d)V', 'c'],
        ['λx. x', 'c'],
        ['O(n log n)', 'c']
    ];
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

        // Scatter fragments, keeping clear of the centered name and of each other.
        const small = width < 576;
        const base = small ? 12 : 16;
        const count = small ? 6 : Math.min(FRAGMENTS.length, Math.round(width / 70));
        const order = FRAGMENTS.map(f => [rand(), f]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
        const nav = document.querySelector('.navbar');
        const topSafe = nav ? Math.max(0, nav.offsetHeight - hero.offsetTop) : 0;
        const boxes = [];
        glyphs = [];
        for (const [text, style] of order) {
            if (glyphs.length >= count) {
                break;
            }
            const size = base * (0.85 + rand() * 0.5);
            const family = style === 'c'
                ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
                : 'Georgia, "Times New Roman", serif';
            const font = `${style === 'm' ? 'italic ' : ''}400 ${size.toFixed(1)}px ${family}`;
            ctx.font = font;
            const w = ctx.measureText(text).width;
            for (let tries = 0; tries < 40; tries++) {
                const x = 12 + rand() * Math.max(1, width - w - 24);
                const y = topSafe + size + 18 + rand() * Math.max(1, height - topSafe - size - 30);
                const cx = (x + w / 2 - width / 2) / (width * (small ? 0.55 : 0.3));
                const cy = (y - size / 2 - height / 2) / (height * (small ? 0.4 : 0.3));
                if (cx * cx + cy * cy < 1) {
                    continue; // behind the name
                }
                const box = [x - 16, y - size - 10, x + w + 16, y + 10];
                if (boxes.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) {
                    continue;
                }
                boxes.push(box);
                glyphs.push({
                    ch: text,
                    font,
                    x,
                    y,
                    alpha: 0.1 + rand() * 0.08,
                    start: (x / width) * 0.4 + rand() * 0.4
                });
                break;
            }
        }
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
            ctx.globalAlpha = 0.06 * (1 - t);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(noiseFrames[Math.floor(t * 40) % noiseFrames.length], 0, 0, width, height);
        }

        for (const g of glyphs) {
            const p = Math.min(1, Math.max(0, (t - g.start) / 0.35));
            if (p <= 0) {
                continue;
            }
            const eased = p * p * (3 - 2 * p);
            ctx.globalAlpha = g.alpha * eased;
            ctx.font = g.font;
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
