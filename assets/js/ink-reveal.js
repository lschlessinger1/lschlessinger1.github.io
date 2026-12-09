// Hero "ink reveal": a scan line sweeps across the hero once on load and inks
// in faint equations and small drawings, the way an ink-detection model
// surfaces letters in the Herculaneum scrolls. Each nods to Lou's work and
// interests. Hover (or tap) one and it comes alive. Purely decorative.
(() => {
    'use strict';

    const hero = document.getElementById('intro-section');
    const layer = document.getElementById('hero-ink');
    if (!hero || !layer) {
        return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SCAN_MS = 2400;
    let uid = 0;

    const rand = (seed => () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    })(1 + Math.floor(Math.random() * 2147483645));
    const shuffle = list => list.map(v => [rand(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
    const f = n => +n.toFixed(2);

    // ---------- Math: a tiny "^{}" / "_{}" notation to MathML ----------
    const WORDS = ['softmax', 'log', 'Prov', 'GP', 'do', 'mc'];
    const OPS = new Set('Σ∫∂∇√¬↔≥←→∼−+=/|(),.⌜⌝·?∀∃>'.split(''));
    function mathTokens(src) {
        const out = [];
        let i = 0;
        while (i < src.length) {
            const rest = src.slice(i);
            const word = WORDS.find(w => rest.startsWith(w) && w !== 'mc');
            const cp = String.fromCodePoint(src.codePointAt(i));
            if (cp === ' ') {
                const next = src[i + 1];
                if (out.length && !out[out.length - 1].startsWith('<mo') && next && !OPS.has(next)) {
                    out.push('<mspace width="0.22em"/>');
                }
                i++;
            } else if (cp === '^' || cp === '_') {
                let body;
                if (src[i + 1] === '{') {
                    const end = src.indexOf('}', i + 2);
                    body = src.slice(i + 2, end);
                    i = end + 1;
                } else {
                    body = String.fromCodePoint(src.codePointAt(i + 1));
                    i += 1 + body.length;
                }
                const base = out.pop() || '<mrow></mrow>';
                out.push(`<${cp === '^' ? 'msup' : 'msub'}>${base}<mrow>${mathTokens(body).join('')}</mrow></${cp === '^' ? 'msup' : 'msub'}>`);
            } else if (word) {
                out.push(`<mi class="up">${word}</mi>`);
                i += word.length;
            } else if (/[0-9]/.test(cp)) {
                const m = rest.match(/^[0-9]+/)[0];
                out.push(`<mn>${m}</mn>`);
                i += m.length;
            } else if (OPS.has(cp)) {
                const prev = out[out.length - 1];
                const prefix = (cp === '−' || cp === 'Σ') && (!prev || prev.startsWith('<mo'));
                const tight = prefix || '/⌜⌝'.includes(cp);
                out.push(`<mo${prefix ? ' form="prefix"' : ''}${tight ? ' lspace="0" rspace="0"' : ''}>${cp}</mo>`);
                i += cp.length;
            } else {
                out.push(`<mi>${cp}</mi>`);
                i += cp.length;
            }
        }
        return out;
    }
    const toMathML = src => `<math display="inline">${mathTokens(src).join('')}</math>`;

    // [kind, content, caption]
    const TEXTS = [
        ['caps', 'ΦΙΛΟΔΗΜΟΥ', 'Philodemus · the Herculaneum papyri'],
        ['caps', 'ΠΕΡΙ ΚΑΚΙΩΝ', 'Philodemus · On Vices'],
        ['caps', 'SPQR', 'The Senate and People of Rome'],
        ['code', 'MI → MIU → … → MU?', 'The MU puzzle · Gödel, Escher, Bach'],
        ['math', 'G ↔ ¬Prov(⌜G⌝)', 'Gödel · Incompleteness'],
        ['math', '1729 = 1^3 + 12^3 = 9^3 + 10^3', 'Hardy & Ramanujan · The taxicab number'],
        ['math', 'ζ(s) = Σ n^{−s}', 'Riemann · The zeta function'],
        ['math', 'e^{iπ} + 1 = 0', 'Euler · The most beautiful identity'],
        ['math', 'V − E + F = 2', 'Euler · Proofs and Refutations'],
        ['math', 'δS = 0', 'The principle of least action'],
        ['math', 'iℏ∂_tψ = Ĥψ', 'Schrödinger · Wave mechanics'],
        ['math', 'Δx Δp ≥ ℏ/2', 'Heisenberg · Uncertainty'],
        ['math', 'E = mc^2', 'Einstein · Mass–energy equivalence'],
        ['math', 'S = A/4', 'Bekenstein & Hawking · Black hole entropy'],
        ['math', 'X(f) = ∫ x(t) e^{−2πift} dt', 'Fourier · Every sound is a sum of waves'],
        ['math', 'H = −Σ p log p', 'Shannon · Information'],
        ['math', 'f ∼ GP(m, k)', 'Gaussian processes · My NeurIPS 2019 paper'],
        ['math', 'P(y | do(x))', 'Pearl · The Book of Why'],
        ['math', 'θ ← θ − η∇L', 'Gradient descent'],
        ['math', 'softmax(QK^T/√d)V', 'Attention'],
        ['code', 'λx.x', 'Church · The lambda calculus'],
        ['code', '1. e4 c5', 'The Sicilian · Grandmasters of Chess'],
        ['mirror', 'saper vedere', 'Leonardo · “Knowing how to see,” in mirror script']
    ];

    // ---------- Drawings ----------
    // Each returns { w, h, svg, enter?, leave? }. Animations marked
    // h-in run on enter, h-out on leave, h-loop run while hovered.
    const anim = (tag, attrs, cls) => `<${tag} class="${cls}" begin="indefinite" ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
    const ease = n => Array(n).fill('0.4 0 0.2 1').join(';');
    const svg = (w, h, body, defs = '', dw = w) => `<svg viewBox="0 0 ${w} ${h}" style="width:calc(${dw}px * var(--ink-scale, 1));height:auto" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
    const SUIT = {
        heart: 'M12 21C12 21 2 14.5 2 8.5 2 5.4 4.4 3 7.3 3 9.4 3 11.1 4.2 12 6c.9-1.8 2.6-3 4.7-3C19.6 3 22 5.4 22 8.5 22 14.5 12 21 12 21z',
        spade: 'M12 2C12 2 3 9 3 14c0 2.8 2.2 5 5 5 1.5 0 2.8-.6 3.5-1.6L10 22h4l-1.5-4.6c.7 1 2 1.6 3.5 1.6 2.8 0 5-2.2 5-5C21 9 12 2 12 2z'
    };

    const DRAWINGS = [
        // Table tennis: a topspin loop over the net, bounce, and away.
        ['Table tennis · Topspin and the Magnus effect', () => {
            const ball = 'M0 0 Q36 -30 74 17 Q88 -4 112 4';
            return {
                w: 150, h: 62,
                svg: svg(150, 62, `
                    <rect x="8" y="44" width="134" height="3" rx="1" fill="currentColor" stroke="none" opacity=".7"/>
                    <path d="M22 47v13M128 47v13M70 47l-6 13M80 47l6 13" opacity=".6"/>
                    <path d="M75 44V32" stroke-width="1.5"/><path d="M71.5 32h7" stroke-width="1.5"/>
                    <path d="M32 26Q68 -4 106 43Q120 22 144 30" stroke-dasharray="1.5 4" opacity=".55"/>
                    <ellipse cx="106" cy="44" rx="5" ry="1.2" fill="currentColor" stroke="none" opacity="0">
                        ${anim('animate', { attributeName: 'opacity', values: '0;0;.9;0', keyTimes: '0;.55;.6;1', dur: '1.2s' }, 'h-in')}
                    </ellipse>
                    <g transform="rotate(-24 20 46)">
                        <ellipse cx="20" cy="26" rx="9" ry="10.5" fill="currentColor" fill-opacity=".35"/>
                        <rect x="17.6" y="35.5" width="4.8" height="11" rx="2" fill="currentColor" stroke="none"/>
                        ${anim('animateTransform', { attributeName: 'transform', type: 'rotate', values: '-24 20 46;-40 20 46;16 20 46;-24 20 46', keyTimes: '0;.3;.55;1', dur: '.7s', additive: 'replace' }, 'h-in')}
                    </g>
                    <circle cx="32" cy="26" r="3.2" fill="currentColor" stroke="none">
                        ${anim('animateMotion', { path: ball, dur: '1.2s', keyPoints: '0;0;1', keyTimes: '0;.2;1', calcMode: 'linear' }, 'h-in')}
                    </circle>`)
            };
        }],
        // Poker: pocket aces that fan open.
        ['Poker · Pocket aces', () => {
            const card = (x, y, rot, wide, suit, red) => `
                <g transform="translate(${x} ${y})"><g transform="rotate(${rot} 14 40)">
                    <rect width="28" height="40" rx="3" fill="currentColor" fill-opacity=".1"/>
                    <g class="${red ? 'ink-red' : ''}" fill="currentColor" stroke="none">
                        <text x="4" y="10" font-family="Georgia, serif" font-size="9">A</text>
                        <path d="${SUIT[suit]}" transform="translate(3.6 12) scale(.27)"/>
                        <path d="${SUIT[suit]}" transform="translate(6.8 13) scale(.6)"/>
                    </g>
                    ${anim('animateTransform', { attributeName: 'transform', type: 'rotate', from: `${rot} 14 40`, to: `${wide} 14 40`, dur: '.5s', fill: 'freeze', ...{ calcMode: 'spline', keySplines: '0.3 0 0.1 1', keyTimes: '0;1' } }, 'h-in')}
                    ${anim('animateTransform', { attributeName: 'transform', type: 'rotate', from: `${wide} 14 40`, to: `${rot} 14 40`, dur: '.4s', fill: 'freeze', ...{ calcMode: 'spline', keySplines: '0.3 0 0.1 1', keyTimes: '0;1' } }, 'h-out')}
                </g></g>`;
            return { w: 64, h: 58, svg: svg(64, 58, card(10, 8, -9, -24, 'spade', false) + card(24, 6, 9, 24, 'heart', true), '', 74) };
        }],
        // Chess: a knight that rears up.
        ['Chess · The knight', () => ({
            w: 40, h: 46,
            svg: svg(40, 46, `
                <g transform="translate(3 2)">
                    <g>
                        <path d="M10 35C10 28 14 24 16 20L11 21C9 21.5 7.5 20 8 18L14 9 15 5 18 8C24 9 28 15 27 25L26 35Z" fill="currentColor" fill-opacity=".3" stroke-width="1.1"/>
                        <circle cx="15.5" cy="12" r=".9" fill="currentColor" stroke="none"/>
                        <path d="M19 9C23 12 25 17 24 24" stroke-width=".9" opacity=".8"/>
                        ${anim('animateTransform', { attributeName: 'transform', type: 'rotate', values: '0 26 35;-14 26 35;-14 26 35;0 26 35', keyTimes: '0;.35;.6;1', dur: '.9s', calcMode: 'spline', keySplines: ease(3) }, 'h-in')}
                    </g>
                    <path d="M7 38h20v-3H7z" fill="currentColor" fill-opacity=".3" stroke-width="1.1"/>
                    <path d="M2 41.5h30" opacity=".5"/>
                </g>`, '', 54)
        })],
        // Gilgamesh: cuneiform pressed into clay, wedge by wedge.
        ['Cuneiform · The Epic of Gilgamesh', () => {
            // [x, y, angle, length, head]: the head sits at (x, y), pointing along the angle.
            const wedges = [
                [3, 17, 0, 22, 7], [14, 6, 90, 22, 7], [21.8, 9.2, 135, 19, 7], [21.8, 24.8, -135, 19, 7],
                [32, 11, 0, 16, 7], [32, 23, 0, 16, 7], [51, 6, 90, 22, 7],
                [58, 12, 45, 0, 8], [58, 24, 45, 0, 8]
            ];
            const n = wedges.length;
            const total = f(0.3 + n * 0.08);
            const body = wedges.map(([x, y, ang, len, head], i) => {
                const t0 = f((0.15 + i * 0.08) / total);
                const t1 = f(Math.min(0.99, t0 + 0.07 / total));
                return `<g transform="translate(${x} ${y}) rotate(${ang})">
                    <path d="M0 ${-head / 2}L${f(head * 0.85)} 0L0 ${head / 2}Z" fill="currentColor" stroke-width=".5"/>
                    ${len > head ? `<path d="M${f(head * 0.7)} 0H${len}" stroke-width="1"/>` : ''}
                    ${anim('animate', { attributeName: 'opacity', values: '1;.1;.1;1;1', keyTimes: `0;${f(0.08 / total)};${t0};${t1};1`, dur: `${total}s` }, 'h-in')}
                </g>`;
            }).join('');
            return { w: 70, h: 34, svg: svg(70, 34, body, '', 80) };
        }],
        // Audio: a periodic speech-like waveform that scrolls while hovered.
        ['Audio · A waveform', () => {
            let d = '';
            for (let i = 0; i <= 200; i++) {
                const env = Math.pow(Math.sin((Math.PI * i) / 50), 2) * (0.55 + 0.45 * Math.sin((Math.PI * i) / 100) ** 2);
                const v = env * (Math.sin(i * 0.9) * 0.7 + Math.sin(i * 0.37) * 0.3) * 11;
                d += `${i ? 'L' : 'M'}${i} ${f(14 + v)}`;
            }
            const id = `wv${uid++}`;
            return {
                w: 100, h: 28,
                svg: svg(100, 28, `<g clip-path="url(#${id})"><g><path d="${d}" stroke-width="1"/>
                    ${anim('animateTransform', { attributeName: 'transform', type: 'translate', from: '0 0', to: '-100 0', dur: '1.6s', repeatCount: 'indefinite' }, 'h-loop')}
                    </g></g>`, `<clipPath id="${id}"><rect width="100" height="28"/></clipPath>`)
            };
        }],
        // Audio: a spectrogram with harmonics and a playhead.
        ['Audio · A spectrogram', () => {
            let cells = '';
            for (let c = 0; c < 18; c++) {
                const f0 = 1.6 + Math.sin(c / 3) * 0.6;
                for (let r = 0; r < 8; r++) {
                    const harm = Math.exp(-Math.pow(((r + 0.5) % f0) - f0 / 2, 2) * 1.4);
                    const e = Math.max(0.08, harm * Math.exp(-r / 6) * (0.5 + 0.5 * Math.sin(c / 2.2) ** 2));
                    cells += `<rect x="${c * 4}" y="${30 - (r + 1) * 3.75}" width="3.2" height="3" rx=".6" fill="currentColor" stroke="none" opacity="${f(e)}"/>`;
                }
            }
            return {
                w: 72, h: 32,
                svg: svg(72, 32, `${cells}<path d="M0 0V31" stroke-width="1.4" opacity="0">
                    ${anim('animate', { attributeName: 'opacity', values: '0;1;1;0', keyTimes: '0;.05;.95;1', dur: '1.4s', repeatCount: 'indefinite' }, 'h-loop')}
                    ${anim('animateTransform', { attributeName: 'transform', type: 'translate', from: '0 0', to: '72 0', dur: '1.4s', repeatCount: 'indefinite' }, 'h-loop')}
                </path>`)
            };
        }],
        // Vision: a Gabor patch whose phase drifts.
        ['Vision · A V1 receptive field', () => {
            const id = `gb${uid++}`;
            let stripes = '';
            for (let k = -6; k <= 6; k++) {
                stripes += `<rect x="${k * 6 - 1.6}" y="-30" width="3.2" height="60" fill="currentColor" stroke="none"/>`;
            }
            return {
                w: 38, h: 38,
                svg: svg(38, 38, `<g mask="url(#${id}m)"><g transform="translate(19 19) rotate(35)"><g>${stripes}
                        ${anim('animateTransform', { attributeName: 'transform', type: 'translate', from: '0 0', to: '6 0', dur: '.7s', repeatCount: 'indefinite' }, 'h-loop')}
                    </g></g></g><circle cx="19" cy="19" r="17.5" opacity=".35"/>`,
                `<radialGradient id="${id}g"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
                 <mask id="${id}m"><circle cx="19" cy="19" r="18" fill="url(#${id}g)"/></mask>`)
            };
        }],
        // Escher: the impossible triangle, which turns a third and lands unchanged.
        ['Escher · The impossible triangle', () => {
            const L = 5;
            const u = 4.4;
            const P = (x, y, z) => [(x - y) * 0.866 * u, ((x + y) * 0.5 - z) * u];
            const tones = ['color-mix(in srgb, currentColor 100%, transparent)', 'color-mix(in srgb, currentColor 62%, var(--color-hero-bg))', 'color-mix(in srgb, currentColor 30%, var(--color-hero-bg))'];
            let body = '';
            const face = (pts, t) => {
                body += `<polygon points="${pts.map(p => `${f(p[0])},${f(p[1])}`).join(' ')}" fill="${tones[t]}" stroke="${tones[t]}" stroke-width=".8"/>`;
            };
            const box = (x0, x1, y0, y1, z0, z1, faces) => {
                if (faces.includes('t')) face([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], 0);
                if (faces.includes('x')) face([P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), P(x1, y0, z0)], 1);
                if (faces.includes('y')) face([P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)], 2);
            };
            box(0, L, 0, 1, 0, 1, 'txy');
            box(L - 1, L, 0, L, 0, 1, 'txy');
            box(L - 1, L, L - 1, L, 0, L, 'txy');
            box(0, 2, 0, 1, 0, 1, 'ty');
            // Centroid of the figure in projected space, for a seamless 120° turn.
            const c = P((L + 0.5) / 2 + 0.25, (L + 0.5) / 2 + 0.25, 0.5 + (L - 1) / 3);
            const ox = 24 - c[0];
            const oy = 24 - c[1];
            return {
                w: 48, h: 48,
                svg: svg(48, 48, `<g transform="translate(${f(ox)} ${f(oy)})"><g>${body}
                    ${anim('animateTransform', { attributeName: 'transform', type: 'rotate', from: `0 ${f(c[0])} ${f(c[1])}`, to: `120 ${f(c[0])} ${f(c[1])}`, dur: '1.1s', calcMode: 'spline', keySplines: '0.6 0 0.2 1', keyTimes: '0;1' }, 'h-in')}
                </g></g>`)
            };
        }],
        // Mondrian: a composition whose colours come in.
        ['Mondrian · Composition with Red, Blue and Yellow', () => {
            const block = (x, y, w, h, color, rest) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="currentColor" fill-opacity="${rest}" stroke="none">
                ${anim('animate', { attributeName: 'fill', to: color, dur: '.35s', fill: 'freeze' }, 'h-in')}
                ${anim('animate', { attributeName: 'fill-opacity', to: '.95', dur: '.35s', fill: 'freeze' }, 'h-in')}
                ${anim('animate', { attributeName: 'fill', to: 'currentColor', dur: '.3s', fill: 'freeze' }, 'h-out')}
                ${anim('animate', { attributeName: 'fill-opacity', to: rest, dur: '.3s', fill: 'freeze' }, 'h-out')}
            </rect>`;
            return {
                w: 52, h: 52,
                svg: svg(52, 52, `
                    ${block(1, 1, 31, 31, '#d62f2f', '.32')}
                    ${block(38, 38, 13, 13, '#1f4fa3', '.22')}
                    ${block(1, 44, 13, 7, '#f2c230', '.14')}
                    <g stroke-width="2.4" stroke-linecap="square">
                        <rect x="1" y="1" width="50" height="50"/>
                        <path d="M32 1V51M1 32H51M14 32V51M1 44H14M38 32V51M38 38H51"/>
                    </g>`)
            };
        }],
        // Leonardo: Vitruvian Man, who spreads into his second pose.
        ['Leonardo · Vitruvian Man', () => {
            const pose = (arms, legs) => `<path d="${arms}"/><path d="${legs}"/>`;
            return {
                w: 50, h: 52,
                svg: svg(50, 52, `
                    <circle cx="25" cy="27.5" r="22.5" opacity=".75"/>
                    <rect x="6.5" y="10.5" width="37" height="37" opacity=".75"/>
                    <g stroke-width="1.1">
                        <circle cx="25" cy="14.5" r="3.2"/>
                        <path d="M25 17.7V33"/>
                        <g>${pose('M7 21.5H43', 'M25 33L21.5 47.5M25 33L28.5 47.5')}</g>
                        <g opacity=".3">${pose('M4.5 14.5L25 22L45.5 14.5', 'M25 33L12 46M25 33L38 46')}
                            ${anim('animate', { attributeName: 'opacity', values: '.3;1;1;.3', keyTimes: '0;.3;.7;1', dur: '1.6s' }, 'h-in')}
                        </g>
                    </g>`)
            };
        }],
        // Euler's formula, by way of a rotating cube (8 − 12 + 6 = 2).
        ['Euler · A cube: 8 − 12 + 6 = 2', () => {
            const id = `cb${uid++}`;
            return {
                w: 46, h: 46,
                svg: svg(46, 46, `<path id="${id}" d="" stroke-width="1.1"/>`),
                init(root) {
                    const path = root.querySelector(`#${id}`);
                    const V = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z])));
                    const E = [];
                    V.forEach((a, i) => V.forEach((b, j) => {
                        if (j > i && a.filter((v, k) => v !== b[k]).length === 1) {
                            E.push([i, j]);
                        }
                    }));
                    let angle = 0.65;
                    let raf = 0;
                    const draw = () => {
                        const tilt = -0.5;
                        const pts = V.map(([x, y, z]) => {
                            const x1 = x * Math.cos(angle) + z * Math.sin(angle);
                            const z1 = -x * Math.sin(angle) + z * Math.cos(angle);
                            const y1 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
                            return [23 + x1 * 12, 23 + y1 * 12];
                        });
                        path.setAttribute('d', E.map(([a, b]) => `M${f(pts[a][0])} ${f(pts[a][1])}L${f(pts[b][0])} ${f(pts[b][1])}`).join(''));
                    };
                    draw();
                    let last = 0;
                    const spin = t => {
                        angle += Math.min(0.05, (t - (last || t)) / 1000 * 2.2);
                        last = t;
                        draw();
                        raf = requestAnimationFrame(spin);
                    };
                    return {
                        enter() {
                            if (!raf) {
                                last = 0;
                                raf = requestAnimationFrame(spin);
                            }
                        },
                        leave() {
                            cancelAnimationFrame(raf);
                            raf = 0;
                        }
                    };
                }
            };
        }]
    ];

    // ---------- Build, measure and place ----------
    function makeFragment(kind, content, caption) {
        const el = document.createElement('div');
        el.className = `ink-frag ink-${kind}`;
        const art = document.createElement('div');
        art.className = 'ink-art';
        let hooks = null;
        if (kind === 'drawing') {
            const d = content();
            art.innerHTML = d.svg;
            if (d.init) {
                hooks = d.init(art);
            }
        } else if (kind === 'math') {
            art.innerHTML = toMathML(content);
        } else {
            art.textContent = content;
        }
        const cap = document.createElement('span');
        cap.className = 'ink-cap';
        cap.textContent = caption;
        el.append(art, cap);
        el._hooks = hooks;
        return el;
    }

    function play(el, entering) {
        if (reduceMotion) {
            return;
        }
        const svgEl = el.querySelector('svg');
        if (svgEl && svgEl.unpauseAnimations) {
            svgEl.unpauseAnimations();
        }
        el.querySelectorAll(entering ? '.h-in, .h-loop' : '.h-out').forEach(a => {
            try {
                a.beginElement();
            } catch {
                // SMIL not supported: the drawing simply stays still.
            }
        });
        if (!entering) {
            el.querySelectorAll('.h-loop').forEach(a => {
                try {
                    a.endElement();
                } catch {
                    // ignore
                }
            });
        }
        if (el._hooks) {
            el._hooks[entering ? 'enter' : 'leave']();
        }
    }

    function layout() {
        const scan = layer.querySelector('.ink-scan');
        layer.textContent = '';
        if (scan) {
            layer.appendChild(scan);
        }
        layer.classList.remove('is-done', 'is-revealing');
        const width = hero.clientWidth;
        const height = hero.clientHeight;
        const small = width < 576;
        const nDrawings = small ? 3 : 7;
        const nTexts = small ? 4 : Math.max(6, Math.round(width / 115));
        const nav = document.querySelector('.navbar');
        const topSafe = nav ? Math.max(0, nav.offsetHeight - hero.offsetTop) : 0;

        const pool = shuffle([
            ...shuffle(DRAWINGS).slice(0, nDrawings).map(([cap, fn]) => makeFragment('drawing', fn, cap)),
            ...shuffle(TEXTS).slice(0, nTexts + 4).map(([kind, text, cap]) => makeFragment(kind, text, cap))
        ]);
        pool.forEach(el => layer.appendChild(el));
        const sizes = pool.map(el => [el.offsetWidth, el.offsetHeight]);

        const cols = small ? 2 : Math.max(4, Math.round(width / 210));
        const rows = small ? 4 : 5;
        const cw = width / cols;
        const ch = (height - topSafe) / rows;
        const inCenter = (x, y, w, h) => {
            const cx = (x + w / 2 - width / 2) / (width * (small ? 0.55 : 0.32));
            const cy = (y + h / 2 - height / 2) / (height * (small ? 0.42 : 0.3));
            return cx * cx + cy * cy < 1;
        };
        const free = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                free.push([c * cw, topSafe + r * ch]);
            }
        }
        const cells = shuffle(free);
        const boxes = [];
        let texts = 0;
        let drawings = 0;
        pool.forEach((el, i) => {
            const [w, h] = sizes[i];
            const isDrawing = el.classList.contains('ink-drawing');
            if ((isDrawing && drawings >= nDrawings) || (!isDrawing && texts >= nTexts)) {
                el.remove();
                return;
            }
            for (let k = 0; k < cells.length; k++) {
                const [x0, y0] = cells[k];
                for (let tries = 0; tries < 8; tries++) {
                    const x = Math.min(width - w - 14, Math.max(14, x0 + rand() * Math.max(1, cw - w)));
                    const y = Math.min(height - h - 14, Math.max(topSafe + 12, y0 + rand() * Math.max(1, ch - h)));
                    if (inCenter(x, y, w, h)) {
                        continue;
                    }
                    const box = [x - 18, y - 12, x + w + 18, y + h + 12];
                    if (boxes.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) {
                        continue;
                    }
                    boxes.push(box);
                    cells.splice(k, 1);
                    el.style.left = `${f(x)}px`;
                    el.style.top = `${f(y)}px`;
                    // When the scan line (from -15% to 110% of the width) passes the centre.
                    const delay = SCAN_MS * ((x + w / 2) / width + 0.15) / 1.25;
                    el.style.setProperty('--d', `${Math.round(delay)}ms`);
                    if (x + w / 2 > width - 150) {
                        el.classList.add('cap-right');
                    } else if (x + w / 2 < 150) {
                        el.classList.add('cap-left');
                    }
                    if (y + h > height - 46) {
                        el.classList.add('cap-above');
                    }
                    if (isDrawing) {
                        drawings++;
                    } else {
                        texts++;
                    }
                    el.dataset.placed = '1';
                    return;
                }
            }
            el.remove();
        });
        pool.filter(el => el.dataset.placed).forEach(el => {
            el.addEventListener('mouseenter', () => play(el, true));
            el.addEventListener('mouseleave', () => play(el, false));
            el.addEventListener('click', () => {
                play(el, true);
                clearTimeout(el._t);
                el.classList.add('is-active');
                el._t = setTimeout(() => {
                    el.classList.remove('is-active');
                    play(el, false);
                }, 2200);
            });
        });
    }

    layout();
    if (reduceMotion) {
        layer.classList.add('is-done');
    } else {
        layer.classList.add('is-revealing');
        setTimeout(() => {
            layer.classList.remove('is-revealing');
            layer.classList.add('is-done');
        }, SCAN_MS + 900);
    }

    let resizeTimer;
    let lastWidth = hero.clientWidth;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (hero.clientWidth === lastWidth) {
                return; // ignore mobile URL-bar height changes
            }
            lastWidth = hero.clientWidth;
            layout();
            layer.classList.add('is-done');
        }, 150);
    });
})();
