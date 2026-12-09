// Hero "ink reveal": a sparse scatter of faint equations and small sketches
// emerges from scan noise once on load. A nod to the Vesuvius ink-detection
// work, to math, physics and CS, and to things Lou loves (table tennis,
// chess, poker, ancient history). Purely decorative.
(() => {
    'use strict';

    const hero = document.getElementById('intro-section');
    const canvas = document.getElementById('ink-canvas');
    if (!hero || !canvas || !canvas.getContext) {
        return;
    }

    const SERIF = 'Georgia, "Times New Roman", serif';
    const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

    // Text fragments: [text, style] with g = papyrus capitals, m = math, c = code.
    const TEXTS = [
        ['ΦΙΛΟΔΗΜΟΥ', 'g'], ['ΠΕΡΙ ΚΑΚΙΩΝ', 'g'], ['SPQR', 'g'],
        ['MI → MIU → MU ?', 'c'],
        ['G ↔ ¬Prov(⌜G⌝)', 'm'],
        ['1729 = 1³ + 12³ = 9³ + 10³', 'm'],
        ['ζ(s) = Σ 1/nˢ', 'm'],
        ['e^(iπ) + 1 = 0', 'm'],
        ['V − E + F = 2', 'm'],
        ['δS = 0', 'm'],
        ['iℏ ∂ψ/∂t = Ĥψ', 'm'],
        ['∫ e^(iS/ℏ) 𝒟x', 'm'],
        ['E = mc²', 'm'],
        ['Δx Δp ≥ ℏ/2', 'm'],
        ['S = A/4', 'm'],
        ['X(f) = ∫ x(t) e^(−2πift) dt', 'm'],
        ['m = 2595 log₁₀(1 + f/700)', 'm'],
        ['H = −Σ p log p', 'm'],
        ['f ~ GP(m, k)', 'c'],
        ['P(y | do(x))', 'c'],
        ['θ ← θ − η∇L', 'c'],
        ['softmax(QKᵀ/√d)V', 'c'],
        ['λx. x', 'c'],
        ['1. e4 c5 2. Nf3', 'c']
    ];

    // Small sketches: [width, height, draw(ctx, x, y)] in CSS px at scale 1.
    const SKETCHES = [
        // Table tennis: paddle, and a topspin ball dipping over the net.
        [118, 44, (c, x, y) => {
            c.beginPath();
            c.ellipse(x + 14, y + 24, 12, 14, -0.5, 0, Math.PI * 2);
            c.stroke();
            c.beginPath();
            c.moveTo(x + 6, y + 35);
            c.lineTo(x + 1, y + 43);
            c.stroke();
            c.setLineDash([2, 4]);
            c.beginPath();
            c.moveTo(x + 30, y + 16);
            c.quadraticCurveTo(x + 70, y - 8, x + 108, y + 34);
            c.stroke();
            c.setLineDash([]);
            c.beginPath();
            c.moveTo(x + 74, y + 26);
            c.lineTo(x + 74, y + 44);
            c.stroke();
            c.beginPath();
            c.arc(x + 110, y + 38, 4, 0, Math.PI * 2);
            c.fill();
        }],
        // Chess: a knight on a corner of the board.
        [46, 46, (c, x, y) => {
            const a = c.globalAlpha;
            c.globalAlpha = a * 0.3;
            for (let i = 0; i < 3; i++) {
                for (let j = 0; j < 3; j++) {
                    if ((i + j) % 2) {
                        c.fillRect(x + i * 15, y + j * 15, 15, 15);
                    }
                }
            }
            c.globalAlpha = a;
            c.strokeRect(x, y, 45, 45);
            c.font = `30px ${SERIF}`;
            c.fillText('♞', x + 8, y + 34);
        }],
        // Poker: pocket aces.
        [50, 42, (c, x, y) => {
            const card = (dx, rot, suit) => {
                c.save();
                c.translate(x + dx, y + 4);
                c.rotate(rot);
                c.beginPath();
                if (c.roundRect) {
                    c.roundRect(0, 0, 26, 36, 3);
                } else {
                    c.rect(0, 0, 26, 36);
                }
                c.stroke();
                c.font = `11px ${SERIF}`;
                c.fillText('A', 4, 12);
                c.font = `14px ${SERIF}`;
                c.fillText(suit, 8, 28);
                c.restore();
            };
            card(4, -0.12, '♠');
            card(20, 0.1, '♥');
        }],
        // Gilgamesh: a few cuneiform wedges.
        [64, 28, (c, x, y) => {
            const wedge = (wx, wy, horizontal) => {
                c.beginPath();
                if (horizontal) {
                    c.moveTo(wx, wy - 4);
                    c.lineTo(wx + 6, wy);
                    c.lineTo(wx, wy + 4);
                    c.closePath();
                    c.fill();
                    c.beginPath();
                    c.moveTo(wx + 5, wy);
                    c.lineTo(wx + 16, wy);
                } else {
                    c.moveTo(wx - 4, wy);
                    c.lineTo(wx, wy + 6);
                    c.lineTo(wx + 4, wy);
                    c.closePath();
                    c.fill();
                    c.beginPath();
                    c.moveTo(wx, wy + 5);
                    c.lineTo(wx, wy + 18);
                }
                c.stroke();
            };
            wedge(x + 2, y + 8, true);
            wedge(x + 2, y + 20, true);
            wedge(x + 24, y + 4, false);
            wedge(x + 32, y + 4, false);
            wedge(x + 40, y + 12, true);
            wedge(x + 46, y + 22, true);
        }],
        // Audio: a decaying waveform.
        [96, 26, (c, x, y) => {
            c.beginPath();
            for (let i = 0; i <= 96; i++) {
                const env = Math.exp(-i / 40);
                const v = Math.sin(i * 0.55) * Math.sin(i * 0.11 + 1) * 11 * env;
                if (i === 0) {
                    c.moveTo(x, y + 13 + v);
                } else {
                    c.lineTo(x + i, y + 13 + v);
                }
            }
            c.stroke();
        }],
        // Audio: a tiny spectrogram.
        [64, 30, (c, x, y) => {
            const a = c.globalAlpha;
            for (let i = 0; i < 16; i++) {
                for (let j = 0; j < 6; j++) {
                    const e = Math.max(0, Math.sin(i * 0.5 + j * 0.9) * Math.exp(-j / 3));
                    c.globalAlpha = a * (0.15 + e * 0.85);
                    c.fillRect(x + i * 4, y + 25 - j * 5, 3, 4);
                }
            }
            c.globalAlpha = a;
        }],
        // Vision: a Gabor patch, the receptive field of a V1 simple cell.
        [32, 32, (c, x, y) => {
            c.save();
            c.beginPath();
            c.arc(x + 16, y + 16, 15, 0, Math.PI * 2);
            c.stroke();
            c.clip();
            c.translate(x + 16, y + 16);
            c.rotate(0.6);
            for (let k = -3; k <= 3; k++) {
                c.fillRect(k * 6 - 1.5, -16, 3, 32);
            }
            c.restore();
        }],
        // Proofs and Refutations: a wireframe cube (8 − 12 + 6 = 2).
        [40, 40, (c, x, y) => {
            c.strokeRect(x, y + 12, 26, 26);
            c.strokeRect(x + 12, y, 26, 26);
            c.beginPath();
            c.moveTo(x, y + 12); c.lineTo(x + 12, y);
            c.moveTo(x + 26, y + 12); c.lineTo(x + 38, y);
            c.moveTo(x, y + 38); c.lineTo(x + 12, y + 26);
            c.moveTo(x + 26, y + 38); c.lineTo(x + 38, y + 26);
            c.stroke();
        }]
    ];

    const DURATION = 2400;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    let items = [];
    let noiseFrames = [];
    let width = 0;
    let height = 0;
    let ink = '201, 219, 234';

    const rand = (seed => () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    })(1 + Math.floor(Math.random() * 2147483645));
    const shuffle = list => list.map(v => [rand(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);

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

        const small = width < 576;
        const base = small ? 12 : 16;
        const scale = small ? 0.75 : 1;
        const nSketches = small ? 3 : 7;
        const nTexts = small ? 4 : Math.max(6, Math.round(width / 95));
        const candidates = [
            ...shuffle(SKETCHES).slice(0, nSketches).map(s => ({ sketch: s })),
            ...shuffle(TEXTS).map(t => ({ text: t }))
        ];
        const nav = document.querySelector('.navbar');
        const topSafe = nav ? Math.max(0, nav.offsetHeight - hero.offsetTop) : 0;
        const boxes = [];
        let textsPlaced = 0;
        items = [];

        for (const cand of candidates) {
            if (cand.text && textsPlaced >= nTexts) {
                break;
            }
            let w;
            let h;
            let item;
            if (cand.sketch) {
                const [sw, sh, fn] = cand.sketch;
                w = sw * scale;
                h = sh * scale;
                item = { w, h, scale, fn };
            } else {
                const [text, style] = cand.text;
                const size = base * (0.85 + rand() * 0.45);
                const family = style === 'c' ? MONO : SERIF;
                const font = `${style === 'm' ? 'italic ' : ''}400 ${size.toFixed(1)}px ${family}`;
                ctx.font = font;
                w = ctx.measureText(text).width;
                h = size;
                item = { text, font, h };
            }
            for (let tries = 0; tries < 50; tries++) {
                const x = 12 + rand() * Math.max(1, width - w - 24);
                const top = topSafe + 14 + rand() * Math.max(1, height - topSafe - h - 28);
                const cx = (x + w / 2 - width / 2) / (width * (small ? 0.55 : 0.3));
                const cy = (top + h / 2 - height / 2) / (height * (small ? 0.4 : 0.3));
                if (cx * cx + cy * cy < 1) {
                    continue; // behind the name
                }
                const box = [x - 18, top - 12, x + w + 18, top + h + 12];
                if (boxes.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) {
                    continue;
                }
                boxes.push(box);
                Object.assign(item, {
                    x,
                    top,
                    alpha: (item.fn ? 0.12 : 0.1) + rand() * 0.07,
                    start: (x / width) * 0.4 + rand() * 0.4
                });
                items.push(item);
                if (item.text) {
                    textsPlaced++;
                }
                break;
            }
        }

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

        ctx.fillStyle = `rgb(${ink})`;
        ctx.strokeStyle = `rgb(${ink})`;
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        ctx.textBaseline = 'alphabetic';
        for (const item of items) {
            const p = Math.min(1, Math.max(0, (t - item.start) / 0.35));
            if (p <= 0) {
                continue;
            }
            ctx.globalAlpha = item.alpha * p * p * (3 - 2 * p);
            if (item.fn) {
                ctx.save();
                ctx.translate(item.x, item.top);
                ctx.scale(item.scale, item.scale);
                ctx.lineWidth = 1.2 / item.scale;
                item.fn(ctx, 0, 0);
                ctx.restore();
            } else {
                ctx.font = item.font;
                ctx.fillText(item.text, item.x, item.top + item.h * 0.8);
            }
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
