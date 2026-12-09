// Hero "ink reveal": faint equations and small sketches are inked in by a
// scan line sweeping across the hero once on load, the way an ink-detection
// model surfaces letters in the Herculaneum scrolls. Fragments nod to math,
// physics, CS, audio and vision, and to things Lou loves. On desktop,
// hovering one reveals where it comes from. Purely decorative.
(() => {
    'use strict';

    const hero = document.getElementById('intro-section');
    const canvas = document.getElementById('ink-canvas');
    if (!hero || !canvas || !canvas.getContext) {
        return;
    }

    const SERIF = 'Georgia, "Times New Roman", serif';
    const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const SANS = getComputedStyle(document.body).fontFamily || 'sans-serif';

    // [text, style, source]. Styles: g = capitals, m = math, c = code.
    // In math, ^{...} and _{...} (or ^x, _x) are typeset as super/subscripts.
    const TEXTS = [
        ['ΦΙΛΟΔΗΜΟΥ', 'g', 'Philodemus, from the Herculaneum papyri'],
        ['ΠΕΡΙ ΚΑΚΙΩΝ', 'g', 'Philodemus, On Vices (Herculaneum)'],
        ['SPQR', 'g', 'Rome, via Mary Beard'],
        ['MI → MIU → MU ?', 'c', 'The MU puzzle, Gödel, Escher, Bach'],
        ['G ↔ ¬Prov(⌜G⌝)', 'm', 'Gödel\'s incompleteness'],
        ['1729 = 1^3 + 12^3 = 9^3 + 10^3', 'm', 'Hardy and Ramanujan\'s taxicab number'],
        ['ζ(s) = Σ 1/n^s', 'm', 'Riemann zeta, Prime Obsession'],
        ['e^{iπ} + 1 = 0', 'm', 'Euler\'s identity, The Joy of x'],
        ['V − E + F = 2', 'm', 'Euler\'s formula, Proofs and Refutations'],
        ['δS = 0', 'm', 'The principle of least action'],
        ['iℏ ∂ψ/∂t = Ĥψ', 'm', 'Schrödinger\'s equation'],
        ['∫ e^{iS/ℏ} 𝒟x', 'm', 'Feynman\'s path integral'],
        ['E = mc^2', 'm', 'Einstein, via Bodanis'],
        ['Δx Δp ≥ ℏ/2', 'm', 'Heisenberg\'s uncertainty principle'],
        ['S = A/4', 'm', 'Black hole entropy, Hawking'],
        ['X(f) = ∫ x(t) e^{−2πift} dt', 'm', 'The Fourier transform'],
        ['m = 2595 log_{10}(1 + f/700)', 'm', 'The mel scale'],
        ['H = −Σ p log p', 'm', 'Shannon entropy'],
        ['f ∼ GP(m, k)', 'm', 'Gaussian processes, my NeurIPS 2019 work'],
        ['P(y | do(x))', 'm', 'Pearl\'s do-calculus, The Book of Why'],
        ['θ ← θ − η∇L', 'm', 'Gradient descent'],
        ['softmax(QK^T/√d)V', 'c', 'Attention'],
        ['λx. x', 'c', 'Lambda calculus'],
        ['1. e4 c5 2. Nf3', 'c', 'The Sicilian, Grandmasters of Chess']
    ];

    const line = (c, pts) => {
        c.beginPath();
        c.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) {
            c.lineTo(pts[i], pts[i + 1]);
        }
        c.stroke();
    };

    // [width, height, source, draw(ctx)] drawn from the item's top-left.
    const SKETCHES = [
        [116, 46, 'Topspin, the Magnus effect', c => {
            c.save();
            c.translate(14, 22);
            c.rotate(-0.45);
            c.beginPath();
            c.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2);
            c.globalAlpha *= 0.45;
            c.fill();
            c.globalAlpha /= 0.45;
            c.stroke();
            c.beginPath();
            c.roundRect ? c.roundRect(-3, 12, 6, 13, 2) : c.rect(-3, 12, 6, 13);
            c.fill();
            c.restore();
            c.setLineDash([2, 4]);
            c.beginPath();
            c.moveTo(30, 14);
            c.quadraticCurveTo(66, -8, 104, 36);
            c.stroke();
            c.setLineDash([]);
            line(c, [62, 30, 82, 30]);
            line(c, [72, 30, 72, 46]);
            c.beginPath();
            c.arc(106, 39, 4, 0, Math.PI * 2);
            c.fill();
        }],
        [44, 44, 'Chess', c => {
            const a = c.globalAlpha;
            c.globalAlpha = a * 0.25;
            c.fillRect(0, 0, 22, 22);
            c.fillRect(22, 22, 22, 22);
            c.globalAlpha = a;
            c.strokeRect(0, 0, 44, 44);
            c.font = `38px ${SERIF}`;
            c.fillText('♞', 4, 38);
        }],
        [50, 42, 'Pocket aces, The Theory of Poker', c => {
            const card = (dx, rot, suit) => {
                c.save();
                c.translate(dx, 4);
                c.rotate(rot);
                c.beginPath();
                c.roundRect ? c.roundRect(0, 0, 26, 36, 3) : c.rect(0, 0, 26, 36);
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
        [56, 28, 'Cuneiform, The Epic of Gilgamesh', c => {
            const wedge = (x, y, flat) => {
                c.beginPath();
                if (flat) {
                    c.moveTo(x, y - 4); c.lineTo(x + 6, y); c.lineTo(x, y + 4);
                } else {
                    c.moveTo(x - 4, y); c.lineTo(x, y + 6); c.lineTo(x + 4, y);
                }
                c.closePath();
                c.fill();
                if (flat) {
                    line(c, [x + 5, y, x + 16, y]);
                } else {
                    line(c, [x, y + 5, x, y + 18]);
                }
            };
            wedge(2, 8, true); wedge(2, 20, true);
            wedge(24, 4, false); wedge(32, 4, false);
            wedge(40, 12, true);
        }],
        [96, 26, 'An audio waveform', c => {
            c.beginPath();
            for (let i = 0; i <= 96; i++) {
                const v = Math.sin(i * 0.55) * Math.sin(i * 0.11 + 1) * 11 * Math.exp(-i / 40);
                if (i === 0) {
                    c.moveTo(0, 13 + v);
                } else {
                    c.lineTo(i, 13 + v);
                }
            }
            c.stroke();
        }],
        [64, 30, 'A spectrogram', c => {
            const a = c.globalAlpha;
            for (let i = 0; i < 16; i++) {
                for (let j = 0; j < 6; j++) {
                    const e = Math.max(0, Math.sin(i * 0.5 + j * 0.9) * Math.exp(-j / 3));
                    c.globalAlpha = a * (0.15 + e * 0.85);
                    c.fillRect(i * 4, 25 - j * 5, 3, 4);
                }
            }
            c.globalAlpha = a;
        }],
        [32, 32, 'A Gabor filter, the V1 receptive field (Hubel and Wiesel)', c => {
            c.save();
            c.beginPath();
            c.arc(16, 16, 15, 0, Math.PI * 2);
            c.stroke();
            c.clip();
            c.translate(16, 16);
            c.rotate(0.6);
            for (let k = -3; k <= 3; k++) {
                c.fillRect(k * 6 - 1.5, -16, 3, 32);
            }
            c.restore();
        }],
        [40, 40, 'A cube: 8 − 12 + 6 = 2', c => {
            c.strokeRect(0, 12, 26, 26);
            c.strokeRect(12, 0, 26, 26);
            line(c, [0, 12, 12, 0]);
            line(c, [26, 12, 38, 0]);
            line(c, [0, 38, 12, 26]);
            line(c, [26, 38, 38, 26]);
        }],
        [44, 40, 'The impossible triangle, after Escher', c => {
            // Penrose triangle: three bars that cannot meet.
            const P = [[22, 0], [44, 38], [0, 38]];
            const t = 7;
            line(c, [P[0][0], P[0][1], P[1][0], P[1][1], P[2][0], P[2][1], P[0][0], P[0][1]]);
            line(c, [22, t * 2, 44 - t * 1.7, 38 - t, t * 1.7, 38 - t, 22, t * 2]);
            line(c, [22, 0, 44 - t * 1.7, 38 - t]);
            line(c, [44, 38, t * 1.7, 38 - t]);
            line(c, [0, 38, 22, t * 2]);
        }],
        [44, 44, 'Vitruvian Man, Leonardo', c => {
            c.beginPath();
            c.arc(22, 23, 20, 0, Math.PI * 2);
            c.stroke();
            c.strokeRect(6, 9, 32, 32);
            c.beginPath();
            c.arc(22, 13, 3, 0, Math.PI * 2);
            c.stroke();
            line(c, [22, 16, 22, 30]);
            line(c, [6, 19, 38, 19]);
            line(c, [3, 13, 22, 20, 41, 13]);
            line(c, [16, 41, 22, 30, 28, 41]);
            line(c, [8, 38, 22, 30, 36, 38]);
        }],
        [56, 44, 'Composition, after Mondrian', c => {
            const a = c.globalAlpha;
            c.globalAlpha = a * 0.55;
            c.fillRect(0, 0, 22, 18);
            c.fillRect(40, 32, 16, 12);
            c.globalAlpha = a * 0.3;
            c.fillRect(22, 32, 18, 12);
            c.globalAlpha = a;
            c.lineWidth *= 1.8;
            c.strokeRect(0, 0, 56, 44);
            line(c, [22, 0, 22, 44]);
            line(c, [0, 18, 56, 18]);
            line(c, [40, 18, 40, 44]);
            line(c, [22, 32, 56, 32]);
            line(c, [0, 32, 22, 32]);
        }],
        [96, 18, 'Saper vedere, in Leonardo\'s mirror writing', c => {
            c.save();
            c.scale(-1, 1);
            c.font = `italic 15px ${SERIF}`;
            c.fillText('saper vedere', -92, 14);
            c.restore();
        }]
    ];

    const DURATION = 2600;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const ctx = canvas.getContext('2d');
    let items = [];
    let width = 0;
    let height = 0;
    let ink = '201, 219, 234';
    let done = false;
    let hovered = null;

    const rand = (seed => () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    })(1 + Math.floor(Math.random() * 2147483645));
    const shuffle = list => list.map(v => [rand(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);

    // Split "e^{iπ} + 1" into runs: [{t, level}] with level 0, 1 (sup) or -1 (sub).
    function parseMath(src) {
        const runs = [];
        let i = 0;
        let buf = '';
        const flush = () => {
            if (buf) {
                runs.push({ t: buf, level: 0 });
                buf = '';
            }
        };
        while (i < src.length) {
            const ch = src[i];
            if ((ch === '^' || ch === '_') && i + 1 < src.length) {
                flush();
                const level = ch === '^' ? 1 : -1;
                if (src[i + 1] === '{') {
                    const end = src.indexOf('}', i + 2);
                    runs.push({ t: src.slice(i + 2, end), level });
                    i = end + 1;
                } else {
                    const cp = String.fromCodePoint(src.codePointAt(i + 1));
                    runs.push({ t: cp, level });
                    i += 1 + cp.length;
                }
            } else {
                buf += ch;
                i++;
            }
        }
        flush();
        return runs;
    }

    function fontFor(style, size) {
        if (style === 'c') {
            return `400 ${size}px ${MONO}`;
        }
        return `${style === 'm' ? 'italic ' : ''}400 ${size}px ${SERIF}`;
    }

    // Measure (and optionally draw) a text item with super/subscripts.
    function setText(item, draw) {
        let x = item.x || 0;
        let w = 0;
        for (const run of item.runs) {
            const size = run.level ? item.size * 0.68 : item.size;
            ctx.font = fontFor(item.style, size);
            const rw = ctx.measureText(run.t).width;
            if (draw) {
                const dy = run.level === 1 ? -item.size * 0.38 : run.level === -1 ? item.size * 0.18 : 0;
                ctx.fillText(run.t, x, item.top + item.size * 0.82 + dy);
            }
            x += rw;
            w += rw;
        }
        return w;
    }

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
        const size = small ? 12 : 15;
        const scale = small ? 0.72 : 0.95;
        const nSketches = small ? 3 : 7;
        const nTexts = small ? 4 : Math.max(6, Math.round(width / 105));
        const nav = document.querySelector('.navbar');
        const topSafe = nav ? Math.max(0, nav.offsetHeight - hero.offsetTop) : 0;

        // Candidate items.
        const pending = shuffle([
            ...shuffle(SKETCHES).slice(0, nSketches).map(([w, h, source, fn]) => ({
                fn, source, scale, w: w * scale, h: h * scale, alpha: 0.15 + rand() * 0.04
            })),
            ...shuffle(TEXTS).map(([text, style, source]) => {
                const item = {
                    runs: style === 'g' ? [{ t: text, level: 0 }] : parseMath(text),
                    style,
                    source,
                    size: size * (0.95 + rand() * 0.1),
                    // Monospace reads heavier, so give it a little less ink.
                    alpha: (style === 'c' ? 0.12 : 0.15) + rand() * 0.04
                };
                item.w = setText(item, false);
                item.h = item.size;
                return item;
            }).slice(0, nTexts + 4)
        ]);

        // Jittered grid: one item per free cell keeps spacing even.
        const cols = small ? 3 : Math.max(4, Math.round(width / 210));
        const rows = small ? 4 : 5;
        const cw = width / cols;
        const ch = (height - topSafe) / rows;
        const inCenter = (x, y, w, h) => {
            const cx = (x + w / 2 - width / 2) / (width * (small ? 0.55 : 0.31));
            const cy = (y + h / 2 - height / 2) / (height * (small ? 0.4 : 0.3));
            return cx * cx + cy * cy < 1;
        };
        const cells = [];
        for (let r = 0; r < rows; r++) {
            for (let c2 = 0; c2 < cols; c2++) {
                cells.push([c2 * cw, topSafe + r * ch]);
            }
        }
        const free = shuffle(cells);
        const boxes = [];
        let texts = 0;
        items = [];
        for (const item of pending) {
            if (!item.fn && texts >= nTexts) {
                continue;
            }
            for (let k = 0; k < free.length; k++) {
                const [cx0, cy0] = free[k];
                let placed = false;
                for (let tries = 0; tries < 6 && !placed; tries++) {
                    const x = Math.min(width - item.w - 12, Math.max(12, cx0 + rand() * Math.max(1, cw - item.w)));
                    const y = Math.min(height - item.h - 14, Math.max(topSafe + 14, cy0 + rand() * Math.max(1, ch - item.h)));
                    if (inCenter(x, y, item.w, item.h)) {
                        continue;
                    }
                    const box = [x - 14, y - 10, x + item.w + 14, y + item.h + 10];
                    if (boxes.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) {
                        continue;
                    }
                    boxes.push(box);
                    item.x = x;
                    item.top = y;
                    item.start = (x + item.w / 2) / width;
                    items.push(item);
                    free.splice(k, 1);
                    placed = true;
                }
                if (placed) {
                    if (!item.fn) {
                        texts++;
                    }
                    break;
                }
            }
        }
    }

    function drawItem(item, alpha) {
        ctx.globalAlpha = alpha;
        if (item.fn) {
            ctx.save();
            ctx.translate(item.x, item.top);
            ctx.scale(item.scale, item.scale);
            ctx.lineWidth = 1.1 / item.scale;
            item.fn(ctx);
            ctx.restore();
        } else {
            setText(item, true);
        }
    }

    // Sweep position s runs from -0.1 to 1.1 across the hero.
    function draw(s) {
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = `rgb(${ink})`;
        ctx.strokeStyle = `rgb(${ink})`;
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.textBaseline = 'alphabetic';

        if (s < 1.1) {
            const x = s * width;
            const band = ctx.createLinearGradient(x - 90, 0, x + 6, 0);
            band.addColorStop(0, `rgba(${ink}, 0)`);
            band.addColorStop(0.85, `rgba(${ink}, 0.05)`);
            band.addColorStop(1, `rgba(${ink}, 0.16)`);
            ctx.globalAlpha = 1;
            ctx.fillStyle = band;
            ctx.fillRect(x - 90, 0, 96, height);
            ctx.fillStyle = `rgb(${ink})`;
        }

        for (const item of items) {
            const p = Math.min(1, Math.max(0, (s - item.start) / 0.12));
            if (p <= 0) {
                continue;
            }
            const eased = p * p * (3 - 2 * p);
            // Freshly inked items glow briefly, then settle.
            const glow = 1 + 1.6 * Math.max(0, 1 - (s - item.start) / 0.35) * eased;
            drawItem(item, Math.min(0.6, item.alpha * eased * glow * (item === hovered ? 3 : 1)));
        }

        if (hovered) {
            ctx.globalAlpha = 0.75;
            ctx.font = `400 12px ${SANS}`;
            const tw = ctx.measureText(hovered.source).width;
            let tx = Math.min(width - tw - 10, Math.max(10, hovered.x + hovered.w / 2 - tw / 2));
            let ty = hovered.top + hovered.h + 18;
            if (ty > height - 8) {
                ty = hovered.top - 10;
            }
            ctx.fillText(hovered.source, tx, ty);
        }
        ctx.globalAlpha = 1;
    }

    function play() {
        const started = performance.now();
        const frame = now => {
            const t = Math.max(0, (now - started) / DURATION);
            draw(-0.1 + t * 1.2);
            if (t < 1) {
                requestAnimationFrame(frame);
            } else {
                done = true;
            }
        };
        requestAnimationFrame(frame);
    }

    layout();
    if (reduceMotion) {
        draw(2);
        done = true;
    } else {
        play();
    }

    if (canHover) {
        hero.addEventListener('mousemove', e => {
            if (!done) {
                return;
            }
            const r = hero.getBoundingClientRect();
            const mx = e.clientX - r.left;
            const my = e.clientY - r.top;
            const hit = items.find(i => mx > i.x - 8 && mx < i.x + i.w + 8 && my > i.top - 8 && my < i.top + i.h + 8) || null;
            if (hit !== hovered) {
                hovered = hit;
                draw(2);
            }
        });
        hero.addEventListener('mouseleave', () => {
            if (hovered) {
                hovered = null;
                draw(2);
            }
        });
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
            hovered = null;
            layout();
            draw(2);
        }, 150);
    });
})();
