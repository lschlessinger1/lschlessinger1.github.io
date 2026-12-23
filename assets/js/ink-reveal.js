// Hero banner: small drawings, equations and inscriptions that nod to Lou's
// work and interests, laid out on the hyperbolic plane (the geometry of
// Escher's Circle Limit prints) and joined by its curved lines where they
// belong together. A scan line inks them in once on load, the way an
// ink-detection model surfaces letters in the Herculaneum scrolls, and then the
// strip drifts slowly. Hover (or tap) an idea and it comes alive; drag to look
// around; click one to bring it beside the name. Purely decorative.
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

    // One seed per visit, so a resize lays out the same ideas again.
    const scanSeed = 1 + Math.floor(Math.random() * 2147483645);
    let seed = scanSeed;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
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

    // [kind, content]
    const TEXTS = [
        ['caps', 'ΦΙΛΟΔΗΜΟΥ'],
        ['caps', 'ΠΕΡΙ ΚΑΚΙΩΝ'],
        ['caps', 'SPQR'],
        ['code', 'MI → MIU → … → MU?'],
        ['math', 'G ↔ ¬Prov(⌜G⌝)'],
        ['math', '1729 = 1^3 + 12^3 = 9^3 + 10^3'],
        ['math', 'ζ(s) = Σ n^{−s}'],
        ['math', 'e^{iπ} + 1 = 0'],
        ['math', 'V − E + F = 2'],
        ['math', 'δS = 0'],
        ['math', 'iℏ∂_tψ = Ĥψ'],
        ['math', 'Δx Δp ≥ ℏ/2'],
        ['math', 'E = mc^2'],
        ['math', 'S = A/4'],
        ['math', 'X(f) = ∫ x(t) e^{−2πift} dt'],
        ['math', 'H = −Σ p log p'],
        ['math', 'f ∼ GP(m, k)'],
        ['math', 'P(y | do(x))'],
        ['math', 'θ ← θ − η∇L'],
        ['math', 'softmax(QK^T/√d)V'],
        ['code', 'λx.x'],
        ['code', '1. e4 c5'],
        ['mirror', 'saper vedere']
    ];

    // ---------- Hover demos for the text fragments ----------
    // Each equation or inscription, when hovered, dissolves into a small
    // animation of the idea behind it. draw(t) returns the SVG body at time t
    // (seconds since hover) and is re-rendered every frame while hovered.
    const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const seg = (t, a, b) => sm((t - a) / (b - a));
    const pd = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('');
    // The parser keeps the first of two fill attributes, so only add the default when extra has none.
    const dot = (x, y, r = 1.8, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" ${extra.includes('fill=') ? '' : 'fill="currentColor"'} stroke="none" ${extra}/>`;
    const ACC = 'var(--ink-accent)';
    const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
    const wire = (V, E, rot, tilt, cx, cy, s) => {
        const pts = V.map(([x, y, z]) => {
            const x1 = x * Math.cos(rot) + z * Math.sin(rot);
            const z1 = -x * Math.sin(rot) + z * Math.cos(rot);
            return [cx + x1 * s, cy + (y * Math.cos(tilt) - z1 * Math.sin(tilt)) * s, z1];
        });
        return E.map(([a, b]) => `<path d="M${f(pts[a][0])} ${f(pts[a][1])}L${f(pts[b][0])} ${f(pts[b][1])}" opacity="${f(0.55 + 0.45 * ((pts[a][2] + pts[b][2]) / 2 > 0 ? 0 : 1))}"/>`).join('')
            + pts.map(p => dot(p[0], p[1], 1.3)).join('');
    };

    const DEMOS = {
        // A carbonised scroll unrolls, and writing appears on the sheet.
        'ΦΙΛΟΔΗΜΟΥ': { w: 92, h: 44, draw(t) {
            const u = sm((t % 4.4) / 2) * (1 - seg(t % 4.4, 3.6, 4.4)) * 0.55;
            const cx = 18;
            const cy = 22;
            const pts = [];
            let len = 0;
            const all = [];
            for (let th = 0; th <= 6 * Math.PI; th += 0.08) {
                const r = 1.2 + 0.55 * th;
                const p = [cx + r * Math.cos(th), cy + r * Math.sin(th)];
                if (all.length) {
                    len += Math.hypot(p[0] - all[all.length - 1][0], p[1] - all[all.length - 1][1]);
                }
                all.push([...p, len]);
            }
            const keep = len * (1 - u);
            all.forEach(p => p[2] <= keep && pts.push(p));
            const end = pts[pts.length - 1];
            const flat = len - keep;
            let ink = '';
            for (let x = 6; x < flat - 3; x += 5) {
                const h = 2 + ((x * 7) % 5);
                ink += `<path d="M${f(end[0] + x)} ${f(end[1] - 3 - h)}v${h}" stroke-width="1" opacity="${f(seg(flat - x, 2, 10) * 0.9)}"/>`;
            }
            return `<path d="${pd(pts)}" stroke-width="1.1"/><path d="M${f(end[0])} ${f(end[1])}h${f(flat)}" stroke-width="1.3"/>${ink}`;
        } },
        // Vesuvius erupts.
        'ΠΕΡΙ ΚΑΚΙΩΝ': { w: 84, h: 50, draw(t) {
            const puffs = range(12, i => {
                const p = ((t * 0.45 + i / 12) % 1);
                const x = 42 + Math.sin(i * 2.3 + p * 3) * p * 7 + p * 14;
                const y = 19 - p * 24;
                return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(2 + p * 8)}" fill="currentColor" fill-opacity="${f(0.4 * (1 - p) * Math.min(1, p * 6))}" stroke="none"/>`;
            }).join('');
            const lava = range(4, i => {
                const p = (t * 0.9 + i / 4) % 1;
                const side = i % 2 ? 1 : -1;
                return dot(42 + side * (2 + p * 12), 19 - Math.sin(p * Math.PI) * 9 + p * 8, 1, `fill="${ACC}" opacity="${f(1 - p)}"`);
            }).join('');
            return `${puffs}${lava}<path d="M2 46L30 22Q35 18 38 20L41 19L46 20Q50 18 54 22L82 46Z" fill="currentColor" fill-opacity=".18"/>`;
        } },
        // A Roman arch: voussoirs drop in, keystone last.
        'SPQR': { w: 64, h: 50, draw(t) {
            const cx = 32;
            const cy = 40;
            const n = 7;
            const order = [0, 6, 1, 5, 2, 4, 3];
            let body = `<path d="M5 40h9v9H5zM50 40h9v9h-9z" fill="currentColor" fill-opacity=".2"/><path d="M2 49.5h60" opacity=".5"/>`;
            order.forEach((k, j) => {
                const a0 = Math.PI + (k / n) * Math.PI;
                const a1 = Math.PI + ((k + 1) / n) * Math.PI;
                const p = seg(t, 0.15 + j * 0.22, 0.45 + j * 0.22);
                const dy = (1 - p) * -26;
                const pts = [[cx + 18 * Math.cos(a0), cy + 18 * Math.sin(a0)], [cx + 27 * Math.cos(a0), cy + 27 * Math.sin(a0)], [cx + 27 * Math.cos(a1), cy + 27 * Math.sin(a1)], [cx + 18 * Math.cos(a1), cy + 18 * Math.sin(a1)]].map(([x, y]) => [x, y + dy]);
                const key = k === 3;
                body += `<path d="${pd(pts)}Z" fill="${key ? ACC : 'currentColor'}" fill-opacity="${key ? f(0.9 * p) : '.22'}" opacity="${f(p)}"/>`;
            });
            return body;
        } },
        // The MU puzzle: the derivation tree grows, and never reaches MU.
        'MI → MIU → … → MU?': { w: 84, h: 46, draw(t) {
            let body = '';
            const nodes = [[42, 5, 0]];
            for (let lvl = 1; lvl <= 3; lvl++) {
                const prev = nodes.filter(n => n[2] === lvl - 1);
                prev.forEach((n, i) => {
                    const kids = lvl === 3 ? 2 : 2;
                    for (let k = 0; k < kids; k++) {
                        const spread = 44 / Math.pow(2, lvl);
                        nodes.push([n[0] + (k ? 1 : -1) * spread * 0.5 * (lvl === 1 ? 1.6 : 1), 5 + lvl * 12, lvl, n, i]);
                    }
                });
            }
            nodes.forEach((n, i) => {
                const p = seg(t, n[2] * 0.45, n[2] * 0.45 + 0.4 + (i % 3) * 0.05);
                if (n[3] && p > 0.02) {
                    const [px, py] = n[3];
                    body += `<path d="M${px} ${py}L${f(px + (n[0] - px) * p)} ${f(py + (n[1] - py) * p)}" opacity=".7"/>`;
                }
                if (p > 0.95) {
                    body += dot(n[0], n[1], 1.7);
                }
            });
            const pulse = 0.5 + 0.5 * Math.sin(t * 5);
            body += `<circle cx="78" cy="41" r="3" stroke-dasharray="1.5 1.5" stroke="${ACC}" opacity="${f(seg(t, 1.6, 2) * (0.4 + 0.5 * pulse))}"/>`;
            return body;
        } },
        // Gödel's strange loop: a point travels a Möbius band and comes back on the other side.
        'G ↔ ¬Prov(⌜G⌝)': { w: 84, h: 44, draw(t) {
            const R = 13;
            const W = 5;
            const proj = (u, v) => {
                const x = (R + v * Math.cos(u / 2)) * Math.cos(u);
                const y = (R + v * Math.cos(u / 2)) * Math.sin(u);
                const z = v * Math.sin(u / 2);
                return [42 + x * 1.75, 21 + y * 0.8 - z * 1.3];
            };
            const edge = range(161, i => proj((i / 160) * 4 * Math.PI, W));
            const rungs = range(24, i => {
                const u = (i / 24) * 2 * Math.PI;
                return `<path d="${pd([proj(u, -W), proj(u, W)])}" opacity=".3"/>`;
            }).join('');
            const u = (t * 1.1) % (4 * Math.PI);
            const [x, y] = proj(u, W * 0.45);
            return `${rungs}<path d="${pd(edge)}" stroke-width="1.1"/>${dot(x, y, 2.2, `fill="${ACC}"`)}`;
        } },
        // 1729: two pairs of cubes with the same total volume.
        '1729 = 1^3 + 12^3 = 9^3 + 10^3': { w: 90, h: 46, draw(t) {
            const c = seg(t % 4.4, 0.5, 1.7) * (1 - seg(t % 4.4, 3, 4.2));
            const a = 1 + 8 * c;
            const b = 12 - 2 * c;
            const cube = (x, s) => {
                const L = s * 2.3;
                const o = L * 0.35;
                const g = 44;
                return `<path d="M${f(x)} ${f(g - L)}h${f(L)}v${f(L)}h${f(-L)}Z" fill="currentColor" fill-opacity=".16"/>
                    <path d="M${f(x)} ${f(g - L)}l${f(o)} ${f(-o)}h${f(L)}v${f(L)}l${f(-o)} ${f(o)}M${f(x + L)} ${f(g - L)}l${f(o)} ${f(-o)}" opacity=".75"/>`;
            };
            const la = a * 2.3;
            return `${cube(6, a)}${cube(6 + la * 1.35 + 6, b)}<path d="M2 44.5h86" opacity=".4"/>`;
        } },
        // The Riemann zeta function: partial sums of n^−s spiral in.
        'ζ(s) = Σ n^{−s}': { w: 80, h: 46, draw(t) {
            if (!this.pts) {
                // ζ(½ + it) for 0 ≤ t ≤ 34, via the alternating series.
                const raw = range(240, k => {
                    const tau = 1 + (k / 239) * 33;
                    let re = 0;
                    let im = 0;
                    let pre = 0;
                    let pim = 0;
                    for (let n = 1; n <= 600; n++) {
                        const m = (n % 2 ? 1 : -1) * Math.pow(n, -0.5);
                        pre = re;
                        pim = im;
                        re += m * Math.cos(tau * Math.log(n));
                        im -= m * Math.sin(tau * Math.log(n));
                    }
                    re = (re + pre) / 2;
                    im = (im + pim) / 2;
                    // Divide by 1 − 2^(1−s) = 1 − √2·e^(−it ln 2).
                    const dr = 1 - Math.SQRT2 * Math.cos(tau * Math.LN2);
                    const di = Math.SQRT2 * Math.sin(tau * Math.LN2);
                    const den = dr * dr + di * di;
                    return [(re * dr + im * di) / den, (im * dr - re * di) / den];
                });
                const xs = raw.map(p => p[0]);
                const ys = raw.map(p => p[1]);
                const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
                const k = Math.min(72 / (x1 - x0), 42 / (y1 - y0));
                const ox = 4 + (72 - (x1 - x0) * k) / 2 - x0 * k;
                const oy = 2 + (42 - (y1 - y0) * k) / 2 + y1 * k;
                this.origin = [ox, oy];
                this.pts = raw.map(([x, y]) => [ox + x * k, oy - y * k]);
            }
            const n = Math.max(2, Math.floor(seg(t % 5, 0, 3.2) * this.pts.length));
            const shown = this.pts.slice(0, n);
            const head = shown[shown.length - 1];
            const [ox, oy] = this.origin;
            const near = Math.max(0, 1 - Math.hypot(head[0] - ox, head[1] - oy) / 4);
            return `<path d="M${f(ox - 4)} ${f(oy)}h8M${f(ox)} ${f(oy - 4)}v8" opacity=".5"/><circle cx="${f(ox)}" cy="${f(oy)}" r="${f(2 + near * 4)}" stroke="${ACC}" opacity="${f(near)}"/>
                <path d="${pd(shown)}" stroke-width="1" opacity="${f(1 - seg(t % 5, 4.4, 5))}"/>${dot(head[0], head[1], 2, `fill="${ACC}"`)}`;
        } },
        // Euler's identity: e^{iθ} turns half a circle, from 1 to −1.
        'e^{iπ} + 1 = 0': { w: 60, h: 46, draw(t) {
            const cx = 30;
            const cy = 23;
            const r = 17;
            const tt = t % 3.6;
            const th = Math.PI * seg(tt, 0.2, 1.6) * (1 - seg(tt, 2.8, 3.5));
            const arc = range(40, i => {
                const a = (th * i) / 39;
                return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
            });
            const x = cx + r * Math.cos(th);
            const y = cy - r * Math.sin(th);
            const land = seg(tt, 1.5, 1.7) * (1 - seg(tt, 2.2, 2.8));
            return `<path d="M${cx - r - 6} ${cy}h${2 * r + 12}M${cx} ${cy - r - 4}v${2 * r + 8}" opacity=".3"/>
                <circle cx="${cx}" cy="${cy}" r="${r}" opacity=".45"/>
                <path d="${pd(arc)}" stroke="${ACC}" stroke-width="1.6"/>
                <path d="M${cx} ${cy}L${f(x)} ${f(y)}"/>${dot(x, y, 2.2, `fill="${ACC}"`)}
                <circle cx="${cx - r}" cy="${cy}" r="${f(2 + land * 5)}" stroke="${ACC}" opacity="${f(land)}"/>`;
        } },
        // Euler's polyhedron formula on a turning octahedron: 6 − 12 + 8 = 2.
        'V − E + F = 2': { w: 46, h: 46, draw(t) {
            const V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
            const E = [];
            V.forEach((a, i) => V.forEach((b, j) => {
                if (j > i && a.some((v, k) => v !== 0 && b[k] === 0) && a.some((v, k) => v === 0 && b[k] !== 0)) {
                    E.push([i, j]);
                }
            }));
            return wire(V, E, 0.4 + t * 1.4, -0.45, 23, 23, 18);
        } },
        // Least action: wobbly trial paths settle onto the true trajectory.
        'δS = 0': { w: 84, h: 44, draw(t) {
            const tt = t % 4;
            const k = 1 - seg(tt, 0.2, 2);
            const path = (amp, m, ph) => pd(range(41, i => {
                const s = i / 40;
                const x = 8 + s * 68;
                const y = 38 - 112 * s * (1 - s) + amp * k * Math.sin(m * Math.PI * s) * Math.cos(ph + t * 2);
                return [x, y];
            }));
            const s = seg(tt, 2, 3.4);
            const bx = 8 + s * 68;
            const by = 38 - 112 * s * (1 - s);
            return `<path d="${path(10, 2, 0)}" opacity=".45"/><path d="${path(-8, 3, 1)}" opacity=".35"/><path d="${path(6, 1, 2)}" opacity=".35"/>
                <path d="${path(0, 1, 0)}" stroke-width="1.4" opacity="${f(0.3 + 0.7 * (1 - k))}"/>
                ${dot(8, 38, 2)}${dot(76, 38, 2)}${s > 0 && s < 1 ? dot(bx, by, 2.4, `fill="${ACC}"`) : ''}`;
        } },
        // Schrödinger: a superposition of two box states sloshes back and forth.
        'iℏ∂_tψ = Ĥψ': { w: 84, h: 42, draw(t) {
            const tau = t * 2.2;
            const dens = [];
            const real = [];
            for (let i = 0; i <= 60; i++) {
                const x = i / 60;
                const p1 = Math.sin(Math.PI * x);
                const p2 = Math.sin(2 * Math.PI * x);
                const re = (p1 * Math.cos(tau) + p2 * Math.cos(4 * tau)) / Math.SQRT2;
                const d = 0.5 * (p1 * p1 + p2 * p2 + 2 * p1 * p2 * Math.cos(3 * tau));
                dens.push([8 + x * 68, 38 - d * 17]);
                real.push([8 + x * 68, 24 - re * 9]);
            }
            return `<path d="M8 6V38H76V6" opacity=".55"/><path d="${pd(dens)}Z" fill="currentColor" fill-opacity=".22" stroke="none"/>
                <path d="${pd(dens)}" stroke-width="1.2"/><path d="${pd(real)}" stroke="${ACC}" stroke-width="1" opacity=".85"/>`;
        } },
        // Heisenberg: squeeze the position and the momentum spreads out.
        'Δx Δp ≥ ℏ/2': { w: 92, h: 42, draw(t) {
            const sx = Math.exp(Math.sin(t * 1.8) * 1.05);
            const sp = 1 / sx;
            const g = (ox, sigma, color) => {
                const pts = range(49, i => {
                    const u = (i / 48 - 0.5) * 8;
                    return [ox + (i / 48) * 38, 38 - (11 / sigma) * Math.exp(-(u * u) / (2 * sigma * sigma))];
                });
                return `<path d="${pd(pts)}Z" fill="currentColor" fill-opacity=".16" stroke="none"/><path d="${pd(pts)}" ${color ? `stroke="${color}"` : ''} stroke-width="1.2"/>`;
            };
            return `<path d="M3 38.5h40M49 38.5h40" opacity=".45"/>${g(4, sx, ACC)}${g(50, sp)}`;
        } },
        // E = mc²: a mass bursts into light, then gathers again.
        'E = mc^2': { w: 64, h: 48, still: 1.2, draw(t) {
            const tt = t % 2.8;
            const burst = seg(tt, 0.5, 1.9);
            const m = 1 - seg(tt, 0.4, 0.6) + seg(tt, 2.2, 2.8);
            let rays = '';
            if (burst > 0 && burst < 1) {
                rays = range(8, i => {
                    const a = (i / 8) * 2 * Math.PI + 0.2;
                    const r0 = 4 + burst * 20;
                    const pts = range(26, j => {
                        const r = r0 + j * 0.4;
                        const w = Math.sin(j * 0.9 - t * 14) * 1.3;
                        return [32 + r * Math.cos(a) - w * Math.sin(a), 24 + r * Math.sin(a) + w * Math.cos(a)];
                    });
                    return `<path d="${pd(pts)}" stroke="${ACC}" stroke-width="1.1" opacity="${f(1 - burst)}"/>`;
                }).join('');
            }
            return `${rays}<circle cx="32" cy="24" r="${f(Math.max(0, m) * 7)}" fill="currentColor" fill-opacity=".45"/>`;
        } },
        // Black hole entropy: matter falls in, the horizon grows, and so do its bits.
        'S = A/4': { w: 60, h: 52, draw(t) {
            const tt = t % 3.2;
            const p = seg(tt, 0, 1.8);
            const R = 9 + 3.5 * seg(tt, 1.7, 2.1) * (1 - seg(tt, 2.8, 3.2));
            const n = Math.round(R * 2.4);
            const bits = range(n, i => {
                const a = (i / n) * 2 * Math.PI + t * 0.3;
                return `<path d="M${f(30 + R * Math.cos(a))} ${f(26 + R * Math.sin(a))}L${f(30 + (R + 2.4) * Math.cos(a))} ${f(26 + (R + 2.4) * Math.sin(a))}" stroke-width="1.3"/>`;
            }).join('');
            const r = 25 * (1 - p) + R * p;
            const a = 5 * p;
            const fall = p < 1 ? dot(30 + r * Math.cos(a), 26 + r * Math.sin(a), 1.8, `fill="${ACC}" opacity="${f(1 - seg(p, 0.85, 1))}"`) : '';
            return `<circle cx="30" cy="26" r="${f(R * 1.6)}" stroke-dasharray="1 3" opacity=".4"/>${bits}<circle cx="30" cy="26" r="${f(R)}" fill="var(--color-hero-bg)" stroke-width="1.2"/>${fall}`;
        } },
        // Fourier: odd harmonics add up to a square wave.
        'X(f) = ∫ x(t) e^{−2πift} dt': { w: 96, h: 40, draw(t) {
            const tt = t % 5;
            const terms = Math.min(7, 1 + Math.floor(tt / 0.55));
            const sum = range(121, i => {
                const x = i / 120;
                let y = 0;
                for (let k = 0; k < terms; k++) {
                    const m = 2 * k + 1;
                    y += Math.sin(m * 2 * Math.PI * 2 * x) / m;
                }
                return [4 + x * 88, 20 - y * 15 * 4 / Math.PI / 1.15];
            });
            const m = 2 * terms - 1;
            const last = range(121, i => [4 + (i / 120) * 88, 20 - (Math.sin(m * 4 * Math.PI * i / 120) / m) * 13]);
            return `<path d="M4 7H26V33H48V7H70V33H92" opacity=".25"/><path d="${pd(last)}" stroke="${ACC}" stroke-width=".9" opacity=".6"/><path d="${pd(sum)}" stroke-width="1.3"/>`;
        } },
        // Shannon entropy: a coin's bias slides; uncertainty peaks at a fair coin.
        'H = −Σ p log p': { w: 72, h: 46, draw(t) {
            const H = p => (p <= 0 || p >= 1 ? 0 : -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p)));
            const curve = range(61, i => [8 + i, 40 - H(i / 60) * 32]);
            const p = 0.5 + 0.47 * Math.sin(t * 1.4);
            const x = 8 + p * 60;
            const y = 40 - H(p) * 32;
            return `<path d="M8 40.5h60" opacity=".45"/><path d="${pd(curve)}" stroke-width="1.2"/>
                <path d="M${f(x)} 40.5V${f(y)}" stroke-dasharray="1.5 2" opacity=".7"/>${dot(x, y, 2.4, `fill="${ACC}"`)}`;
        } },
        // Gaussian process: draws from the posterior, pinned at the data.
        'f ∼ GP(m, k)': { w: 96, h: 44, draw(t) {
            const obs = [[0.18, -0.4], [0.5, 0.5], [0.8, -0.1]];
            const mean = x => {
                let num = 0;
                let den = 0;
                obs.forEach(([ox, oy]) => {
                    const w = Math.exp(-((x - ox) ** 2) / 0.02);
                    num += w * oy;
                    den += w;
                });
                return num / (den + 0.05);
            };
            const sd = x => 0.12 + 0.7 * (1 - Math.max(...obs.map(([ox]) => Math.exp(-((x - ox) ** 2) / 0.012))));
            const X = x => 4 + x * 88;
            const Y = y => 22 - y * 13;
            const band = [...range(61, i => [X(i / 60), Y(mean(i / 60) + 1.6 * sd(i / 60))]), ...range(61, i => [X(1 - i / 60), Y(mean(1 - i / 60) - 1.6 * sd(1 - i / 60))])];
            const sample = (seed, color) => `<path d="${pd(range(61, i => {
                const x = i / 60;
                const g = Math.sin(x * 9 + seed + t * 1.1) * 0.6 + Math.sin(x * 17 + seed * 2 - t * 0.8) * 0.4;
                return [X(x), Y(mean(x) + 1.3 * sd(x) * g)];
            }))}" ${color ? `stroke="${color}"` : 'opacity=".55"'} stroke-width="1"/>`;
            return `<path d="${pd(band)}Z" fill="currentColor" fill-opacity=".12" stroke="none"/>
                <path d="${pd(range(61, i => [X(i / 60), Y(mean(i / 60))]))}" stroke-dasharray="2 2" opacity=".6"/>
                ${sample(0)}${sample(2.1)}${sample(4.2, ACC)}${obs.map(([x, y]) => dot(X(x), Y(y), 2)).join('')}`;
        } },
        // do(x): intervening on X cuts the arrow from its cause.
        'P(y | do(x))': { w: 68, h: 46, draw(t) {
            const tt = t % 4;
            const cut = seg(tt, 0.6, 1) * (1 - seg(tt, 3.3, 3.8));
            const Z = [34, 8];
            const Xn = [12, 38];
            const Yn = [56, 38];
            const arrow = (a, b, extra = '') => {
                const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
                const s = [a[0] + 5 * Math.cos(ang), a[1] + 5 * Math.sin(ang)];
                const e = [b[0] - 5.5 * Math.cos(ang), b[1] - 5.5 * Math.sin(ang)];
                const h1 = [e[0] - 3.5 * Math.cos(ang - 0.45), e[1] - 3.5 * Math.sin(ang - 0.45)];
                const h2 = [e[0] - 3.5 * Math.cos(ang + 0.45), e[1] - 3.5 * Math.sin(ang + 0.45)];
                return `<path d="${pd([s, e])}${pd([h1, e, h2])}" ${extra}/>`;
            };
            const mid = [(Z[0] + Xn[0]) / 2, (Z[1] + Xn[1]) / 2];
            const gap = cut * 4;
            const zx = `<g opacity="${f(1 - cut * 0.75)}"><path d="M${f(Z[0] - 3)} ${f(Z[1] + 4)}L${f(mid[0] + gap * 0.6)} ${f(mid[1] - gap)}" stroke-dasharray="${cut > 0.05 ? '2 2' : 'none'}"/>${cut < 0.05 ? arrow(Z, Xn) : `<path d="M${f(mid[0] - gap * 0.6)} ${f(mid[1] + gap)}L${f(Xn[0] + 3)} ${f(Xn[1] - 4)}" stroke-dasharray="2 2"/>`}</g>`;
            const flow = seg(tt, 1.1, 2.2);
            const fx = Xn[0] + (Yn[0] - Xn[0]) * flow;
            return `${zx}${arrow(Z, Yn)}${arrow(Xn, Yn)}
                <circle cx="${Z[0]}" cy="${Z[1]}" r="4.5"/><circle cx="${Yn[0]}" cy="${Yn[1]}" r="4.5"/>
                <circle cx="${Xn[0]}" cy="${Xn[1]}" r="4.5" fill="${ACC}" fill-opacity="${f(cut * 0.9)}" stroke="${cut > 0.5 ? ACC : 'currentColor'}"/>
                ${flow > 0 && flow < 1 ? dot(fx, Xn[1], 1.6, `fill="${ACC}"`) : ''}`;
        } },
        // Gradient descent zigzags down a narrow valley.
        'θ ← θ − η∇L': { w: 76, h: 46, draw(t) {
            const cx = 44;
            const cy = 24;
            const rot = -0.3;
            const P = (u, v) => [cx + u * Math.cos(rot) - v * Math.sin(rot), cy + u * Math.sin(rot) + v * Math.cos(rot)];
            const rings = [8, 16, 24, 32].map(c => `<ellipse cx="${cx}" cy="${cy}" rx="${c}" ry="${f(c * 0.42)}" transform="rotate(${f(rot * 180 / Math.PI)} ${cx} ${cy})" opacity="${f(0.55 - c / 90)}"/>`).join('');
            const steps = range(16, k => P(-33 * Math.pow(0.8, k), 12 * Math.pow(-0.72, k)));
            const tt = Math.max(0, t) % 4.2;
            const n = Math.min(steps.length - 1, Math.floor(tt / 0.2));
            const fr = Math.min(1, (tt - n * 0.2) / 0.2);
            const cur = n < steps.length - 1 ? [steps[n][0] + (steps[n + 1][0] - steps[n][0]) * fr, steps[n][1] + (steps[n + 1][1] - steps[n][1]) * fr] : steps[n];
            return `${rings}${dot(cx, cy, 1.2)}<path d="${pd([...steps.slice(0, n + 1), cur])}" stroke="${ACC}" stroke-width="1" opacity=".8"/>${dot(cur[0], cur[1], 2.2, `fill="${ACC}"`)}`;
        } },
        // Attention: each query spreads its weight over the keys.
        'softmax(QK^T/√d)V': { w: 84, h: 42, draw(t) {
            const n = 7;
            const X = i => 8 + i * 11.3;
            const q = t * 1.1;
            const qi = Math.floor(q) % n;
            const qf = sm(q % 1 * 2.5);
            const weights = j => {
                const w = k => {
                    const raw = range(n, i => Math.exp(2.2 * Math.cos((i - k) * 1.3 + k) + (i === k ? 1 : 0)));
                    const s = raw.reduce((a, b) => a + b, 0);
                    return raw.map(v => v / s);
                };
                const a = w((qi + n - 1) % n);
                const b = w(qi);
                return a[j] + (b[j] - a[j]) * qf;
            };
            const qx = X((qi + n - 1) % n) + (X(qi) - X((qi + n - 1) % n)) * qf;
            const lines = range(n, j => `<path d="M${f(qx)} 34L${f(X(j))} 8" stroke-width="${f(0.5 + weights(j) * 4)}" opacity="${f(0.15 + weights(j) * 1.6)}"/>`).join('');
            return `${lines}${range(n, j => dot(X(j), 8, f(1.4 + weights(j) * 3.5))).join('')}${range(n, j => dot(X(j), 34, 1.4, 'opacity=".5"')).join('')}${dot(qx, 34, 2.6, `fill="${ACC}"`)}`;
        } },
        // λx.x: whatever goes in comes out unchanged.
        'λx.x': { w: 84, h: 36, draw(t) {
            const cyc = 1.8;
            const k = Math.floor(t / cyc) % 3;
            const p = (t % cyc) / cyc;
            const x = 4 + p * 76;
            const inside = x > 32 && x < 52;
            const shape = (cx, cy) => [
                `<circle cx="${f(cx)}" cy="${cy}" r="4" fill="${ACC}" stroke="none"/>`,
                `<rect x="${f(cx - 3.6)}" y="${cy - 3.6}" width="7.2" height="7.2" fill="${ACC}" stroke="none"/>`,
                `<path d="M${f(cx)} ${cy - 4.5}L${f(cx + 4.5)} ${cy + 3.5}H${f(cx - 4.5)}Z" fill="${ACC}" stroke="none"/>`
            ][k];
            return `<path d="M2 18H30M54 18H82" stroke-dasharray="1.5 2.5" opacity=".4"/>${inside ? '' : shape(x, 18)}
                <rect x="30" y="7" width="24" height="22" rx="3" fill="var(--color-hero-bg)" stroke-width="1.2"/>
                 <path d="M37.5 11.5Q40 11 42 15L47 25M42 17L37 25" opacity="${f(0.5 + (inside ? 0.5 : 0))}"/>`;
        } },
        // The Sicilian: 1. e4 c5 on a tiny board.
        '1. e4 c5': { w: 48, h: 48, draw(t) {
            const tt = t % 3.6;
            const s = 5.25;
            const o = 3;
            let body = '';
            for (let r = 0; r < 8; r++) {
                for (let c = 0; c < 8; c++) {
                    if ((r + c) % 2) {
                        body += `<rect x="${f(o + c * s)}" y="${f(o + r * s)}" width="${s}" height="${s}" fill="currentColor" fill-opacity=".16" stroke="none"/>`;
                    }
                }
            }
            body += `<rect x="${o}" y="${o}" width="${8 * s}" height="${8 * s}" opacity=".6"/>`;
            const at = (file, rank) => [o + (file + 0.5) * s, o + (8 - rank + 0.5) * s];
            const e = seg(tt, 0.3, 0.9) * (1 - seg(tt, 3, 3.5));
            const c5 = seg(tt, 1.3, 1.9) * (1 - seg(tt, 3, 3.5));
            for (let file = 0; file < 8; file++) {
                const [wx, wy] = at(file, 2);
                const [bx, by] = at(file, 7);
                const wdy = file === 4 ? -2 * s * e : 0;
                const bdy = file === 2 ? 2 * s * c5 : 0;
                body += `<circle cx="${f(wx)}" cy="${f(wy + wdy)}" r="1.8" fill="${file === 4 && e > 0 ? ACC : 'currentColor'}" stroke="none"/>`;
                body += `<circle cx="${f(bx)}" cy="${f(by + bdy)}" r="1.6" fill="var(--color-hero-bg)" stroke-width=".9"/>`;
            }
            return body;
        } },
        // Saper vedere: a camera obscura casts the world upside down.
        'saper vedere': { w: 88, h: 46, draw(t) {
            const tt = t % 4;
            const ph = seg(tt, 0.1, 1.4) * (1 - seg(tt, 3.3, 3.9));
            const hole = [42, 23];
            const sx = 78;
            const m = (sx - hole[0]) / (hole[0] - 10);
            const Yi = y => hole[1] + (hole[1] - y) * m;
            const ray = (y, col) => {
                const p = [10, y];
                const q = [sx, Yi(y)];
                const len = Math.hypot(hole[0] - 10, hole[1] - y) + Math.hypot(sx - hole[0], q[1] - hole[1]);
                return `<path d="${pd([p, hole, q])}" stroke="${col}" stroke-width=".9" stroke-dasharray="${f(len)} ${f(len)}" stroke-dashoffset="${f(len * (1 - ph))}" opacity=".75"/>`;
            };
            const tree = 'M10 36V26M10 9L17 26H3Z';
            const ix = sx - 6;
            const img = `M${ix} ${f(Yi(36))}V${f(Yi(26))}M${ix} ${f(Yi(9))}L${f(ix + 4)} ${f(Yi(26))}H${f(ix - 4)}Z`;
            return `<path d="${tree}" fill="currentColor" fill-opacity=".3"/><path d="M42 3V20.5M42 25.5V43" stroke-width="2"/><path d="M${sx} 3V43" opacity=".4"/>
                ${ray(9, ACC)}${ray(36, 'currentColor')}<path d="${img}" fill="${ACC}" fill-opacity=".45" stroke="${ACC}" opacity="${f(seg(ph, 0.7, 1))}"/>`;
        } }
    };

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

    // ---------- Drawings that are redrawn over time ----------
    // draw(t) returns the SVG body t seconds after the hover starts; `still` is
    // the moment shown at rest.

    // Spatial cognition: a dot roams a box, and a grid cell fires at the points
    // of a hexagonal lattice.
    const gridCell = () => {
        const N = 2600;
        const path = [[24, 24]];
        const spikes = [];
        let heading = 0.7;
        let noise = 7;
        const step = () => (noise = (noise * 16807) % 2147483647) / 2147483647 - 0.5;
        const a = 13.5;
        const h = a * Math.sqrt(3) / 2;
        for (let i = 1; i < N; i++) {
            let [x, y] = path[i - 1];
            heading += step() * 0.75;
            x += Math.cos(heading) * 1.1;
            y += Math.sin(heading) * 1.1;
            if (x < 3 || x > 45) {
                heading = Math.PI - heading;
                x = Math.min(45, Math.max(3, x));
            }
            if (y < 3 || y > 45) {
                heading = -heading;
                y = Math.min(45, Math.max(3, y));
            }
            path.push([x, y]);
            const line = Math.round((y - 24) / h);
            const shift = (Math.abs(line) % 2) * a / 2;
            const cx = 24 + shift + Math.round((x - 24 - shift) / a) * a;
            if (Math.hypot(x - cx, y - 24 - line * h) < 2.7) {
                spikes.push([i, x, y]);
            }
        }
        return {
            w: 48, h: 48, still: 7,
            draw(t) {
                const n = Math.max(2, Math.min(N, Math.floor((t % 8.5) / 6.5 * N)));
                const fired = spikes.filter(p => p[0] < n).map(p => `M${f(p[1])} ${f(p[2])}h0`).join('');
                const trail = n < N ? `<path d="${pd(path.slice(Math.max(0, n - 130), n))}" stroke-width=".8" opacity=".6"/>${dot(...path[n - 1], 2)}` : '';
                return `<rect x="1" y="1" width="46" height="46" rx="2" opacity=".5"/><path d="${fired}" stroke="${ACC}" stroke-width="1.7" opacity=".75"/>${trail}`;
            }
        };
    };

    // Multimodal: a sound and an image meet at one point.
    const fusion = () => ({
        w: 84, h: 50, still: 0,
        draw(t) {
            const tt = t % 3.8;
            const k = seg(tt, 0.4, 1.7) * (1 - seg(tt, 2.9, 3.6));
            const glow = seg(tt, 1.5, 1.9) * (1 - seg(tt, 2.5, 3));
            const to = (x, y) => [x + (42 - x) * k, y + (42 - y) * k];
            const wave = range(61, i => {
                const env = Math.sin(Math.PI * i / 60) * (0.6 + 0.4 * Math.cos(i * 0.21));
                return to(2 + i * 0.52, 13 + Math.sin(i * 0.85 + t * 5) * 9 * env);
            });
            const image = [0.2, 0.35, 0.3, 0.15, 0.4, 0.9, 0.75, 0.25, 0.3, 0.8, 0.95, 0.45, 0.1, 0.35, 0.5, 0.2].map((v, i) => {
                const [x, y] = to(58 + (i % 4) * 6, 2 + Math.floor(i / 4) * 6);
                const size = f(5.2 * (1 - 0.8 * k));
                return `<rect x="${f(x)}" y="${f(y)}" width="${size}" height="${size}" rx=".6" fill="currentColor" fill-opacity="${v}" stroke="none"/>`;
            }).join('');
            return `<path d="M22 25L39 40M66 28L45 40" stroke-dasharray="1.5 3" opacity=".5"/><g opacity="${f(1 - 0.75 * k)}"><path d="${pd(wave)}" stroke-width="1.1"/>${image}</g>
                <circle cx="42" cy="42" r="${f(3 + glow * 5)}" stroke="${ACC}" opacity="${f(glow * 0.8)}"/>${dot(42, 42, f(2.2 + k * 1.4), `fill="${ACC}"`)}`;
        }
    });

    // Escher: one tiling of the plane whose tiles pass from birds to fish. Each
    // edge has a matching opposite edge, so the tiles always fit together.
    const tiling = () => {
        const W = 21;
        const H = 15;
        const COLS = 4;
        const ROWS = 3;
        const BIRD = {
            top: [[0, 0], [3, -1.5], [7, -1], [10, -5], [15.5, -9], [14.5, -3], [17, -0.5], [21, 0]],
            side: [[0, 0], [-1.5, 2], [-6, 4.5], [-1.5, 6], [0.5, 10], [0, 15]]
        };
        const FISH = {
            top: [[0, 0], [2, -2.4], [5, -4], [8.5, -4.6], [12, -4], [15, -2.6], [18, -1], [21, 0]],
            side: [[0, 0], [-3, 2.5], [-5.4, 5.5], [-5.4, 9], [-3, 12.5], [0, 15]]
        };
        const mix = (key, m) => BIRD[key].map((p, i) => [p[0] + (FISH[key][i][0] - p[0]) * m, p[1] + (FISH[key][i][1] - p[1]) * m]);
        return {
            w: 98, h: 58, still: 0,
            draw(t) {
                const wave = 2.6 * Math.sin(t * 1.5);
                const m = c => sm((c - 0.5 + wave) / (COLS - 2));
                let body = '';
                for (let r = 0; r < ROWS; r++) {
                    for (let c = 0; c < COLS; c++) {
                        const at = (pts, dx, dy) => pts.map(p => [9 + c * W + dx + p[0], 11 + r * H + dy + p[1]]);
                        const top = mix('top', m(c));
                        const outline = [
                            ...at(top, 0, 0),
                            ...at(mix('side', m(c + 1)), W, 0).slice(1),
                            ...at(top, 0, H).reverse().slice(1),
                            ...at(mix('side', m(c)), 0, 0).reverse().slice(1)
                        ];
                        const eye = at([[0.6 - m(c) * 1.2, 4.2 + m(c) * 1.6]], 0, 0)[0];
                        body += `<path d="${pd(outline)}Z" fill="currentColor" fill-opacity="${(r + c) % 2 ? 0.55 : 0.08}" stroke-width=".9"/><circle cx="${f(eye[0])}" cy="${f(eye[1])}" r=".9" fill="${(r + c) % 2 ? 'var(--color-hero-bg)' : 'currentColor'}" stroke="none"/>`;
                    }
                }
                return body;
            }
        };
    };

    // Chess: a knight visits every square of a 6 × 6 board once.
    const knightsTour = () => {
        const n = 6;
        const s = 7.8;
        const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
        const seen = new Set([0]);
        const tour = [0];
        const moves = v => JUMPS.map(([dx, dy]) => [v % n + dx, Math.floor(v / n) + dy])
            .filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n).map(([x, y]) => y * n + x).filter(q => !seen.has(q));
        // Go to the square with the fewest ways on, and back up when stuck.
        const extend = () => tour.length === n * n || moves(tour[tour.length - 1])
            .map(q => [moves(q).length, q]).sort((a, b) => a[0] - b[0])
            .some(([, q]) => {
                seen.add(q);
                tour.push(q);
                if (extend()) {
                    return true;
                }
                seen.delete(q);
                tour.pop();
                return false;
            });
        extend();
        const at = v => [1 + (v % n + 0.5) * s, 1 + (Math.floor(v / n) + 0.5) * s];
        const pts = tour.map(at);
        const squares = range(n * n, v => (v + Math.floor(v / n)) % 2 ? `M${f(1 + (v % n) * s)} ${f(1 + Math.floor(v / n) * s)}h${s}v${s}h${-s}Z` : '').join('');
        return {
            w: 49, h: 49, still: 7,
            draw(t) {
                const p = Math.min(pts.length - 1, (t % 8) / 6.4 * (pts.length - 1));
                const i = Math.floor(p);
                const k = sm((p - i) * 1.6);
                const next = pts[Math.min(i + 1, pts.length - 1)];
                const x = pts[i][0] + (next[0] - pts[i][0]) * k;
                const y = pts[i][1] + (next[1] - pts[i][1]) * k;
                return `<path d="${squares}" fill="currentColor" fill-opacity=".16" stroke="none"/><rect x="1" y="1" width="${n * s}" height="${n * s}" opacity=".6"/>
                    <path d="${pd([...pts.slice(0, i + 1), [x, y]])}" stroke-width=".9" opacity=".8"/>${pts.slice(0, i + 1).map(q => dot(...q, 1)).join('')}${dot(x, y, 2.4, `fill="${ACC}"`)}`;
            }
        };
    };

    // Rome: a hand abacus works out 27 + 15 = 42. The upper bead counts five.
    const abacus = () => ({
        w: 58, h: 50, still: 1.2,
        draw(t) {
            const tt = t % 5;
            const a = seg(tt, 0.2, 0.8) * (1 - seg(tt, 4.2, 4.8));
            const b = seg(tt, 1.8, 2.5);
            const state = [[0, 0, 0], [0, 2, 7], [0, 4, 2]];
            const bead = (x, y, on) => `<circle cx="${x}" cy="${f(y)}" r="2.5" fill="${on > 0.5 ? ACC : 'currentColor'}" fill-opacity="${on > 0.5 ? 0.95 : 0.35}" stroke="none"/>`;
            const blend = pick => pick(state[1]) * a * (1 - b) + pick(state[2]) * a * b;
            return `<rect x="1" y="1" width="56" height="48" rx="3" opacity=".7"/>${[0, 1, 2].map(c => {
                const x = 12 + c * 17;
                const five = blend(q => (q[c] >= 5 ? 1 : 0));
                const ones = range(4, i => {
                    const on = blend(q => (q[c] % 5 > i ? 1 : 0));
                    return bead(x, 44 - (3 - i) * 5.2 - on * 5, on);
                }).join('');
                return `<path d="M${x} 6V15M${x} 23V44" stroke-width="4.4" opacity=".16"/>${bead(x, 6.5 + five * 8, five)}${ones}`;
            }).join('')}<path d="M1 19H57" opacity=".5"/>`;
        }
    });

    // Model search: Bayesian optimization tries a point, updates its belief, and
    // tries wherever it expects the most improvement (the lower curve).
    const modelSearch = () => {
        const goal = x => Math.exp(-((x - 0.72) ** 2) / 0.012) + 0.55 * Math.exp(-((x - 0.25) ** 2) / 0.02) - 0.3;
        const kernel = (a, b) => 0.3 * Math.exp(-((a - b) ** 2) / 0.02);
        const solve = (A, y) => {
            const M = A.map((line, i) => [...line, y[i]]);
            for (let i = 0; i < M.length; i++) {
                for (let j = 0; j < M.length; j++) {
                    if (j !== i) {
                        const q = M[j][i] / M[i][i];
                        M[j] = M[j].map((v, k) => v - q * M[i][k]);
                    }
                }
            }
            return M.map((line, i) => line[line.length - 1] / line[i]);
        };
        const X = range(61, i => i / 60);
        const tried = [0.08, 0.45];
        const steps = range(7, () => {
            const K = tried.map((a, i) => tried.map((b, j) => kernel(a, b) + (i === j ? 1e-4 : 0)));
            const alpha = solve(K, tried.map(goal));
            const best = Math.max(...tried.map(goal));
            const rows = X.map(x => {
                const k = tried.map(q => kernel(x, q));
                const mean = k.reduce((sum, v, i) => sum + v * alpha[i], 0);
                const sd = Math.sqrt(Math.max(1e-6, 0.3 - solve(K, k).reduce((sum, v, i) => sum + v * k[i], 0)));
                const z = (mean - best) / sd;
                const pdf = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
                const cdf = 1 / (1 + Math.exp(-1.7 * z));
                return [mean, sd, Math.max(0, (mean - best) * cdf + sd * pdf)];
            });
            const top = Math.max(...rows.map(q => q[2]));
            const pick = X[rows.findIndex(q => q[2] === top)];
            const out = { rows, top, pick, seen: [...tried] };
            tried.push(pick);
            return out;
        });
        const px = x => 3 + x * 84;
        const py = y => 21 - y * 17;
        return {
            w: 90, h: 50, still: 4.8,
            draw(t) {
                const { rows, top, pick, seen } = steps[Math.min(steps.length - 1, Math.floor((t % 6.2) / 0.75))];
                const best = seen.reduce((q, x) => (goal(x) > goal(q) ? x : q));
                const band = [...X.map((x, i) => [px(x), py(rows[i][0] + rows[i][1])]), ...X.map((x, i) => [px(x), py(rows[i][0] - rows[i][1])]).reverse()];
                const gain = X.map((x, i) => [px(x), 48 - rows[i][2] / top * 9]);
                return `<path d="${pd(band)}Z" fill="currentColor" fill-opacity=".14" stroke="none"/><path d="${pd(X.map((x, i) => [px(x), py(rows[i][0])]))}"/>
                    <path d="M3 48.5H87" opacity=".4"/><path d="${pd(gain)}" stroke-width=".9" opacity=".7"/><path d="M${f(px(pick))} 38V${f(py(goal(pick)))}" stroke="${ACC}" stroke-dasharray="1.5 2"/>
                    ${seen.map(x => dot(px(x), py(goal(x)), 1.8)).join('')}<circle cx="${f(px(best))}" cy="${f(py(goal(best)))}" r="4" stroke="${ACC}"/>`;
            }
        };
    };

    // Fragments about the same thing: hovering one faintly lights the others.
    const RELATED = [
        ['Audio · A waveform', 'Audio · A spectrogram', 'X(f) = ∫ x(t) e^{−2πift} dt', 'Multimodal · Sound and sight'],
        ['Vision · A V1 receptive field', 'softmax(QK^T/√d)V', 'Multimodal · Sound and sight', 'saper vedere'],
        ['Chess · The knight', "Chess · A knight's tour", '1. e4 c5'],
        ['SPQR', 'Rome · A hand abacus', 'ΦΙΛΟΔΗΜΟΥ', 'ΠΕΡΙ ΚΑΚΙΩΝ', 'Cuneiform · The Epic of Gilgamesh'],
        ['Leonardo · Vitruvian Man', 'saper vedere', 'Mondrian · Composition with Red, Blue and Yellow'],
        ['Escher · The impossible triangle', 'Escher · Birds and fish', 'G ↔ ¬Prov(⌜G⌝)', 'MI → MIU → … → MU?', 'λx.x'],
        ['Model search · Bayesian optimization', 'f ∼ GP(m, k)', 'θ ← θ − η∇L', 'P(y | do(x))'],
        ['Spatial cognition · A grid cell', 'Euler · A cube: 8 − 12 + 6 = 2', 'V − E + F = 2'],
        ['Table tennis · Topspin and the Magnus effect', 'δS = 0'],
        ['Poker · Pocket aces', 'H = −Σ p log p', 'P(y | do(x))'],
        ['iℏ∂_tψ = Ĥψ', 'Δx Δp ≥ ℏ/2', 'E = mc^2', 'S = A/4', 'δS = 0'],
        ['ζ(s) = Σ n^{−s}', 'e^{iπ} + 1 = 0', '1729 = 1^3 + 12^3 = 9^3 + 10^3']
    ];

    const DRAWINGS = [
        ['Spatial cognition · A grid cell', gridCell],
        ['Multimodal · Sound and sight', fusion],
        ['Escher · Birds and fish', tiling],
        ["Chess · A knight's tour", knightsTour],
        ['Rome · A hand abacus', abacus],
        ['Model search · Bayesian optimization', modelSearch],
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
    let frags = [];
    let timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const clearTimers = () => {
        timers.forEach(clearTimeout);
        timers = [];
    };

    // Redraw `target` with draw(t) every frame from enter() until shortly after leave().
    function animate(el, target, draw, atRest) {
        let raf = 0;
        let start = 0;
        const frame = now => {
            start = start || now;
            target.innerHTML = draw(Math.max(0, now - start) / 1000);
            raf = requestAnimationFrame(frame);
        };
        return {
            enter() {
                cancelAnimationFrame(raf);
                start = 0;
                raf = requestAnimationFrame(frame);
            },
            leave() {
                // Let the fade-out finish before stopping.
                setTimeout(() => {
                    if (!el.matches(':hover') && !el.classList.contains('is-active')) {
                        cancelAnimationFrame(raf);
                        raf = 0;
                        atRest?.();
                    }
                }, 400);
            }
        };
    }

    function makeFragment(kind, content, name = content) {
        const el = document.createElement('div');
        el.className = `ink-frag ink-${kind}`;
        el.dataset.name = name;
        const art = document.createElement('div');
        art.className = 'ink-art';
        el.append(art);
        const demo = kind !== 'drawing' && DEMOS[content];
        if (kind === 'drawing') {
            const d = content();
            if (d.draw) {
                // At rest the accent color stays out, like the other drawings.
                const still = d.draw(d.still).replaceAll(ACC, 'currentColor');
                art.innerHTML = svg(d.w, d.h, still);
                const target = art.firstChild;
                el._hooks = animate(el, target, d.draw, () => {
                    target.innerHTML = still;
                });
                el.classList.add('is-live');
            } else {
                art.innerHTML = d.svg;
                el._hooks = d.init ? d.init(art) : null;
            }
        } else if (kind === 'math') {
            art.innerHTML = toMathML(content);
        } else {
            art.textContent = content;
        }
        if (demo) {
            const box = document.createElement('div');
            box.className = 'ink-demo';
            box.innerHTML = svg(demo.w, demo.h, demo.draw(reduceMotion ? demo.still ?? 2 : 0));
            el.append(box);
            el.classList.add('has-demo', 'is-live');
            el._hooks = animate(el, box.firstChild, t => demo.draw(t));
        }
        return el;
    }

    function play(el, entering) {
        const related = RELATED.filter(group => group.includes(el.dataset.name)).flat();
        frags.forEach(frag => {
            frag.classList.toggle('is-linked', entering && frag !== el && related.includes(frag.dataset.name));
        });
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

    // ---------- The curved banner ----------
    // The hyperbolic plane, tiled by right-angled polygons and drawn in the band
    // model: an endless strip in which tiles shrink toward the top and bottom
    // edges. Moving along the strip is a plain sideways shift, so everything is
    // laid out once and the browser only slides two layers.
    //
    // Points are complex numbers [re, im] in the Poincaré disk, and isometries are
    // pairs [a, b] that send z to (az + b) / (conj(b)z + conj(a)).
    const TAU = Math.PI * 2;
    const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
    const mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
    const conj = p => [p[0], -p[1]];
    const div = (p, q) => {
        const n = q[0] * q[0] + q[1] * q[1];
        return [(p[0] * q[0] + p[1] * q[1]) / n, (p[1] * q[0] - p[0] * q[1]) / n];
    };
    const apply = ([a, b], z) => div(add(mul(a, z), b), add(mul(conj(b), z), conj(a)));
    const compose = ([a, b], [c, d]) => [add(mul(a, c), mul(b, conj(d))), add(mul(a, d), mul(b, conj(c)))];
    const shift = p => {
        const k = 1 / Math.sqrt(1 - p[0] * p[0] - p[1] * p[1]);
        return [[k, 0], [p[0] * k, p[1] * k]];
    };
    const polar = (r, t) => [r * Math.cos(t), r * Math.sin(t)];
    // Disk to strip (the inverse hyperbolic tangent) and back.
    const toStrip = z => {
        const q = div([1 + z[0], z[1]], [1 - z[0], -z[1]]);
        return [Math.log(q[0] * q[0] + q[1] * q[1]) / 4, Math.atan2(q[1], q[0]) / 2];
    };
    const toDisk = w => {
        const p = polar(Math.exp(2 * w[0]), 2 * w[1]);
        return div([p[0] - 1, p[1]], [p[0] + 1, p[1]]);
    };
    // Strip half-height, and size relative to the middle of the strip.
    const EDGE = Math.PI / 4;
    const sizeAt = w => Math.cos(2 * w[1]);
    const distance = (a, b) => Math.atanh(Math.min(0.9999999, Math.hypot(...apply(shift([-a[0], -a[1]]), b))));

    // Inradius and circumradius of the tile, whose corners are all right angles.
    const SIDES = 5;
    const INNER = Math.acosh(Math.SQRT1_2 / Math.sin(Math.PI / SIDES));
    const OUTER = Math.acosh(1 / Math.tan(Math.PI / SIDES));
    // How far along the middle until the colored tiling repeats.
    const PERIOD = 2 * (INNER + OUTER);

    // One period of the tiling, in strip coordinates. Four tiles meet at each
    // corner, so they take two colors like a chessboard.
    const TILES = (() => {
        const mids = range(SIDES, k => polar(Math.tanh(INNER / 2), k * TAU / SIDES));
        const corners = range(SIDES, k => polar(Math.tanh(OUTER / 2), (k + 0.5) * TAU / SIDES));
        // A half turn about the middle of an edge lands on the next tile.
        const turns = mids.map(m => compose(compose(shift(m), [[0, 1], [0, 0]]), shift([-m[0], -m[1]])));
        const found = [];
        const queue = [[[[1, 0], [0, 0]], 0]];
        while (queue.length) {
            const [tile, color] = queue.shift();
            const at = toStrip(apply(tile, [0, 0]));
            const near = Math.max(0.02, 0.2 * sizeAt(at));
            if (at[0] < -1 || at[0] > PERIOD + 1 || Math.abs(at[1]) > 0.762 || found.some(t => Math.hypot(t.at[0] - at[0], t.at[1] - at[1]) < near)) {
                continue;
            }
            found.push({ at, color, corners: corners.map(z => toStrip(apply(tile, z))), mids: mids.map(z => toStrip(apply(tile, z))) });
            turns.forEach(turn => queue.push([compose(tile, turn), 1 - color]));
        }
        return found.filter(t => t.at[0] > -0.01 && t.at[0] < PERIOD - 0.01);
    })();

    // Lou's own subjects come first, next to the name.
    const FIRST = ['Audio · A waveform', 'Multimodal · Sound and sight', 'Model search · Bayesian optimization'];
    const IDEAS = new Map([
        ...DRAWINGS.map(([name, fn]) => [name, ['drawing', fn, name]]),
        ...TEXTS.map(([kind, text]) => [text, [kind, text]])
    ]);

    // Where a clicked idea goes, as a share of the width either side of the middle.
    const FOCUS = 0.34;
    const GAP = 225; // px between ideas, in the middle of the strip
    const MIN_SIZE = 0.45;

    const block = className => Object.assign(document.createElement('div'), { className });
    const track = block('ink-track'); // the ideas
    const web = block('ink-track'); // their links and tiles
    const SCAN = layer.querySelector('.ink-scan');
    let items = [];
    let loop = 0; // px before the ideas repeat
    let period = 0; // px before the tiling repeats
    let offset = 0;
    let width = 0;
    let height = 0;
    let unit = 1; // px per unit of the strip
    let midline = 0; // px from the top to the middle of the strip

    // The edges are geodesics; a quadratic through each midpoint is within a pixel.
    function outline({ corners, mids }, px) {
        const v = corners.map(px);
        const m = mids.map(px);
        return `M${f(v[0][0])} ${f(v[0][1])}${range(SIDES, k => {
            const [a, b, mid] = [v[k], v[(k + 1) % SIDES], m[(k + 1) % SIDES]];
            return `Q${f(2 * mid[0] - (a[0] + b[0]) / 2)} ${f(2 * mid[1] - (a[1] + b[1]) / 2)} ${f(b[0])} ${f(b[1])}`;
        }).join('')}Z`;
    }

    function drawTiling(px) {
        const paths = ['', ''];
        TILES.forEach(tile => {
            paths[tile.color] += outline(tile, px);
        });
        const copies = Math.ceil(width / period) + 2;
        return `<svg class="ink-tiles" width="${f(copies * period)}" height="${height}"><defs><g id="ink-tile"><path d="${paths[0]}"/><path fill="var(--ink-tile)" d="${paths[1]}"/></g></defs>${
            range(copies, i => `<use href="#ink-tile" x="${f((i - 0.5) * period)}"/>`).join('')}</svg>`;
    }

    const wrap = x => x - Math.round(x / loop) * loop;

    // Give each idea the free tile closest to the ideas it belongs with.
    function assign(spots) {
        const groups = shuffle(RELATED);
        const leads = group => group.some(name => FIRST.includes(name));
        // One lead goes on each side of the name: sound or sound and sight, and model search.
        const order = new Set([
            shuffle(FIRST.slice(0, 2))[0],
            FIRST[2],
            ...[...groups].sort((a, b) => leads(b) - leads(a)).flatMap(group => [...group].sort((a, b) => FIRST.includes(b) - FIRST.includes(a))),
            ...shuffle([...IDEAS.keys()])
        ]);
        const free = [...spots];
        const placed = new Map();
        for (const name of order) {
            if (!free.length) {
                break;
            }
            const kin = groups.filter(group => group.includes(name)).flat().map(n => placed.get(n)).filter(Boolean);
            let best = 0;
            let least = Infinity;
            free.forEach((spot, i) => {
                const cost = i * 0.004 + (kin.length ? Math.min(...kin.map(k => distance(k.z, spot.z))) : 0);
                if (cost < least) {
                    least = cost;
                    best = i;
                }
            });
            placed.set(name, free.splice(best, 1)[0]);
        }
        return placed;
    }

    // Join each group with the shortest set of geodesics, skipping any long ones.
    function join() {
        const pairs = [];
        RELATED.forEach(group => {
            const rest = items.filter(item => group.includes(item.name));
            const joined = rest.splice(0, 1);
            while (rest.length) {
                const [, a, b] = joined.flatMap(p => rest.map(q => [distance(p.z, q.z), p, q])).reduce((x, y) => (y[0] < x[0] ? y : x));
                if (distance(a.z, b.z) < 1.7) {
                    pairs.push([a, b]);
                }
                joined.push(...rest.splice(rest.indexOf(b), 1));
            }
        });
        return pairs;
    }

    const shape = (className, body) => {
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        el.setAttribute('class', className);
        el.innerHTML = body;
        return el;
    };

    function drawLink([a, b], px) {
        // Walk the geodesic from a to b, stopping short of both. A link that would
        // cross another idea is left out.
        const c = apply(shift([-a.z[0], -a.z[1]]), b.z);
        const r = Math.hypot(...c);
        const back = shift(a.z);
        const steps = 48;
        const drawn = [];
        for (let i = 0; i <= steps; i++) {
            const s = Math.tanh(Math.atanh(r) * i / steps) / r;
            const [x, y] = px(toStrip(apply(back, [c[0] * s, c[1] * s])));
            const over = items.find(o => Math.abs(y - o.y) < o.h / 2 + 4 && Math.abs(x - o.x) < o.w / 2 + 6);
            if (!over) {
                drawn.push([x, y]);
            } else if (over !== a && over !== b) {
                return null;
            }
        }
        if (drawn.length < 2) {
            return null;
        }
        const d = `M${drawn.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;
        // The second path is the pulse that runs along the link on hover.
        const dots = [drawn[0], drawn.at(-1)].map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.8"/>`).join('');
        const el = shape('ink-link', `<path d="${d}"/>${dots}<path class="ink-pulse" pathLength="1" d="${d}"/>`);
        return { el, ends: [a, b], x: (a.x + b.x) / 2, home: (a.x + b.x) / 2, points: drawn.filter((p, i) => i % 4 === 0) };
    }

    const words = { half: 0, y: 0, tall: 0 }; // the name and tagline, from the middle of the banner
    let movers = []; // ideas and links, each shifted by whole loops as it leaves the view
    function build() {
        seed = scanSeed;
        clearTimers();
        width = hero.clientWidth;
        height = hero.clientHeight;
        const small = width < 768;
        const narrow = width < 1100;
        const nav = document.querySelector('.navbar');
        const topSafe = nav ? Math.max(0, nav.offsetHeight - hero.offsetTop) : 0;
        const half = (height - topSafe) / 2;
        unit = half / EDGE;
        midline = topSafe + half;
        const px = w => [w[0] * unit, midline + w[1] * unit];
        period = PERIOD * unit;

        // Tiles large enough to hold an idea. On phones and tablets the middle is all name,
        // so only the tiles above and below it count.
        const box = hero.getBoundingClientRect();
        const textTop = document.getElementById('full-name').getBoundingClientRect().top - box.top;
        const textBottom = document.getElementById('tagline').getBoundingClientRect().bottom - box.top;
        const widest = Math.max(...['full-name', 'tagline'].map(id => document.getElementById(id).offsetWidth));
        Object.assign(words, { half: widest / 2, y: (textTop + textBottom) / 2, tall: (textBottom - textTop) / 2 - 8 });
        const beside = small ? 0 : width * FOCUS;
        // Open with the large middle tiles on either side of the name, not behind it.
        const middle = TILES.filter(tile => tile.color === 0 && Math.abs(tile.at[1]) < 0.05).map(tile => px(tile.at)[0]);
        const opening = shiftBy => {
            const clear = range(5, i => middle.map(x => x + (i - 2) * period + shiftBy)).flat()
                .filter(x => Math.abs(x) > words.half + 90 && Math.abs(x) < width / 2 - 90);
            const [left, right] = [Math.max(...clear.filter(x => x < 0)), Math.min(...clear.filter(x => x > 0))];
            return clear.length * 1000 + (Number.isFinite(left + right) ? 2000 - Math.abs(left + right) : 0);
        };
        offset = narrow ? 0 : range(60, i => i / 60 * period).reduce((a, b) => (opening(b) > opening(a) ? b : a));
        const findSpots = copies => {
            const spots = [];
            for (let i = 0; i < copies; i++) {
                TILES.forEach(tile => {
                    const at = [tile.at[0] + (i - copies / 2) * PERIOD, tile.at[1]];
                    const [x, y] = px(at);
                    const size = 1.27 * sizeAt(at) * Math.min(1.4, half / 235) * (small ? 1.35 : 1);
                    const margin = 36 * size;
                    if (tile.color === 0 && size > MIN_SIZE && !(narrow && y + margin > textTop && y - margin < textBottom)) {
                        spots.push({ z: toDisk(at), x, y, size, cell: outline(tile, w => px([w[0] + (i - copies / 2) * PERIOD, w[1]])) });
                    }
                });
            }
            // Largest first and, among equals, whatever starts out beside the name.
            const rank = s => -Math.round(s.size * 4) * 1000 + Math.abs(Math.abs(wrap(s.x + offset)) - beside);
            spots.sort((a, b) => rank(a) - rank(b));

            // Leave room between ideas, also across the seam where the strip repeats.
            const roomy = [];
            spots.forEach(s => {
                if (roomy.every(o => {
                    const dx = Math.abs(s.x - o.x);
                    return Math.hypot(Math.min(dx, loop - dx), (s.y - o.y) * 1.5) > GAP * Math.min(s.size + 0.15, 1.4);
                })) {
                    roomy.push(s);
                }
            });
            return roomy;
        };
        // Make the loop long enough for every idea to have its own tile.
        let copies = Math.max(2, Math.ceil((width + 320) / period));
        loop = copies * period;
        let spots = findSpots(copies);
        while (spots.length < IDEAS.size && copies < 7) {
            copies++;
            loop = copies * period;
            spots = findSpots(copies);
        }

        track.textContent = '';
        web.textContent = '';
        layer.append(web, track);
        items = [...assign(spots)].map(([name, spot]) => {
            const el = makeFragment(...IDEAS.get(name));
            track.append(el);
            return { el, name, home: spot.x, ...spot };
        });
        frags = items.map(item => item.el);
        const sizes = frags.map(el => [el.offsetWidth, el.offsetHeight]);
        items.forEach((item, i) => {
            const [w, h] = sizes[i];
            const fit = Math.min(1.5, 150 / w, 88 / h);
            // Writing stays readable even in the small tiles.
            const scale = Math.max(fit * item.size, item.el.classList.contains('ink-drawing') ? 0 : Math.min(fit, 0.8));
            Object.assign(item, { w: w * scale, h: h * scale });
            const { style } = item.el;
            style.top = `${f(item.y)}px`;
            style.setProperty('--s', f(scale));
            // Small ideas grow to a readable size while they play.
            const big = Math.max(scale, Math.min(fit, 1.2));
            style.setProperty('--big', f(big));
            // A clicked one comes closer still, as far as the space beside the name allows.
            const roomX = small ? width - 32 : 2 * (width * FOCUS - words.half - 20);
            const roomY = 2 * Math.min(item.y - topSafe, height - item.y) - 12;
            style.setProperty('--closer', f(Math.max(scale, Math.min(big * 1.5, roomX / w, roomY / h))));
            item.strength = Math.min(0.78, 0.36 + 0.42 * item.size);
            const delay = SCAN_MS * ((wrap(item.x + offset) + width / 2) / width + 0.15) / 1.25;
            item.delay = Math.min(SCAN_MS, Math.max(0, delay));
            style.setProperty('--d', `${Math.round(item.delay)}ms`);
            listen(item);
        });
        const links = join().map(pair => drawLink(pair, px)).filter(Boolean);
        links.forEach(link => {
            web.append(link.el);
            link.ends.forEach((item, i) => {
                (item.links ??= []).push([link.el, i === 1, link.ends[1 - i]]);
            });
        });
        const cells = items.map(item => {
            item.cellEl = shape('ink-cell', `<path d="${item.cell}"/>`);
            web.prepend(item.cellEl);
            return { el: item.cellEl, ends: [item], home: item.home };
        });
        movers = [...items, ...links, ...cells];
        movers.forEach(m => {
            m.turn = null;
        });
        layer.innerHTML = drawTiling(px);
        layer.append(web, track);
        if (SCAN) {
            layer.append(SCAN);
        }
        slide(0);
    }

    // How clear of the name a box is, from 0 (touching) to 1 and up.
    const clearance = (x, y, halfW, halfH) => Math.max(
        (Math.abs(x) - words.half - halfW) / 70,
        (Math.abs(y - words.y) - words.tall - halfH) / 26
    );
    const step = t => Math.round(sm(t) * 16) / 16;

    // Move the strip by dx, and bring round whatever has left the view.
    function slide(dx) {
        offset = (offset + dx) % loop;
        const x = width / 2 + offset;
        track.style.transform = `translate3d(${f(x)}px, 0, 0)`;
        web.style.transform = track.style.transform;
        const tiles = layer.firstChild;
        tiles.style.transform = `translate3d(${f((x % period + period) % period - period)}px, 0, 0)`;
        movers.forEach(m => {
            const turnsAway = Math.round((m.home + offset) / loop);
            if (turnsAway !== m.turn) {
                m.turn = turnsAway;
                m.x = m.home - turnsAway * loop;
                if (m.ends) {
                    m.el.style.left = `${f(-turnsAway * loop)}px`;
                } else {
                    m.el.style.left = `${f(m.x)}px`;
                }
            }
            if (m.strength) {
                // Near the name, or at the edge of the screen, an idea fades out as a whole.
                const inside = (width / 2 - Math.abs(m.x + offset) - m.w / 2) / (width < 768 ? 24 : 40);
                const fade = step(Math.min(inside, clearance(m.x + offset, m.y, m.w / 2, m.h / 2)));
                if (fade !== m.fade) {
                    m.fade = fade;
                    m.el.style.setProperty('--f', fade);
                    m.el.style.setProperty('--a', f(m.strength * fade));
                    m.el.classList.toggle('is-faded', fade < 0.3);
                }
            } else if (m.points) {
                // A link shows only as much as the fainter of the ideas it joins,
                // and not at all if it would run behind the name.
                const dx = offset - turnsAway * loop;
                const least = Math.min(...m.ends.map(end => end.fade));
                const fade = least && Math.min(least, step(Math.min(...m.points.map(([x, y]) => clearance(x + dx, y, 0, 0)))));
                if (fade !== m.fade) {
                    m.fade = fade;
                    m.el.style.setProperty('--f', fade);
                }
            }
        });
    }

    // ---------- Hover, click, drag and drift ----------
    let hot = null; // under the cursor
    let focus = null; // clicked, and brought beside the name
    let drag = null;
    let glide = 0; // px per second left over from a drag

    const light = (item, on) => {
        play(item.el, on);
        item.cellEl.classList.toggle('is-lit', on);
        (item.links || []).forEach(([el, backward]) => {
            el.classList.toggle('is-backward', backward);
            el.classList.toggle('is-lit', on);
        });
    };

    // The other ideas step back while one has the attention.
    const hush = () => layer.classList.toggle('is-hushed', Boolean(hot || focus));

    function release() {
        if (focus) {
            const item = focus;
            focus = null;
            hush();
            clearTimeout(item.timer);
            item.el.classList.remove('is-active', 'is-close');
            if (item !== hot) {
                light(item, false);
            }
        }
    }

    function listen(item) {
        item.el.addEventListener('mouseenter', () => {
            if (!drag) {
                stopPreview();
                item.el.classList.add('is-in');
                hot = item;
                hush();
                light(item, true);
            }
        });
        item.el.addEventListener('mouseleave', () => {
            if (hot === item) {
                hot = null;
                hush();
            }
            if (focus !== item) {
                light(item, false);
            }
        });
    }

    function choose(item) {
        release();
        stopPreview();
        focus = item;
        hush();
        item.el.classList.add('is-in', 'is-active', 'is-close');
        light(item, true);
        item.timer = setTimeout(release, 5000);
        if (reduceMotion) {
            slide(awayFromName(item));
        }
    }

    // How far a clicked idea is from its place beside the name (or, on phones, the middle).
    const awayFromName = item => {
        const x = item.x + offset;
        return (width < 768 ? 0 : (x < 0 ? -1 : 1) * width * FOCUS) - x;
    };

    const onText = target => Boolean(target.closest('#full-name, #tagline, a, button'));
    hero.addEventListener('pointerdown', event => {
        if (event.button === 0 && !onText(event.target)) {
            drag = { x: event.clientX, from: event.clientX, time: event.timeStamp, moved: false, target: event.target };
            glide = 0;
        }
    });
    // Dragging the strip should not select the text around it.
    hero.addEventListener('mousedown', event => {
        if (!onText(event.target)) {
            event.preventDefault();
        }
    });
    window.addEventListener('pointermove', event => {
        if (!drag || (!drag.moved && Math.abs(event.clientX - drag.from) < 5)) {
            return;
        }
        if (!drag.moved) {
            drag.moved = true;
            release();
            stopPreview();
            hero.classList.add('is-dragging');
        }
        const dx = event.clientX - drag.x;
        const dt = Math.max(1, event.timeStamp - drag.time);
        glide = glide * 0.6 + (dx / dt * 1000) * 0.4;
        drag.x = event.clientX;
        drag.time = event.timeStamp;
        slide(dx);
    });
    const drop = event => {
        if (!drag) {
            return;
        }
        const { moved, target, time } = drag;
        drag = null;
        hero.classList.remove('is-dragging');
        if (event.type === 'pointercancel' || !moved || event.timeStamp - time > 80) {
            glide = 0;
        }
        if (event.type === 'pointerup' && !moved) {
            const item = items.find(i => i.el.contains(target));
            if (item) {
                choose(item);
            } else {
                release();
            }
        }
    };
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);

    // ---------- Tiles under the cursor ----------
    // They light up in turn and fade, leaving a short trail.
    let cursor = null; // px from the banner's top left corner
    let checked = null; // where the last look was
    let underfoot = null;
    function leaveTile() {
        if (underfoot) {
            const { el } = underfoot;
            el.classList.remove('is-lit');
            setTimeout(() => el.remove(), 1400);
            underfoot = null;
        }
    }
    function tread() {
        if (!cursor || drag) {
            leaveTile();
            return;
        }
        const x = cursor[0] - width / 2 - offset;
        if (checked && Math.hypot(x - checked[0], cursor[1] - checked[1]) < 3) {
            return;
        }
        checked = [x, cursor[1]];
        // The tile whose center is nearest, as the hyperbolic plane measures it.
        const here = toDisk([0, (cursor[1] - midline) / unit]);
        let least = OUTER / 2;
        let found = null;
        TILES.forEach((tile, i) => {
            const turn = Math.round((x - tile.at[0] * unit) / period);
            const dx = tile.at[0] + turn * PERIOD - x / unit;
            const far = Math.abs(dx) < 1 ? distance(here, toDisk([dx, tile.at[1]])) : Infinity;
            if (far < least) {
                least = far;
                found = { tile, turn, key: `${i} ${turn}` };
            }
        });
        if (found?.key === underfoot?.key) {
            return;
        }
        leaveTile();
        if (found) {
            const { tile, turn, key } = found;
            const el = shape('ink-step', `<path d="${outline(tile, w => [(w[0] + turn * PERIOD) * unit, midline + w[1] * unit])}"/>`);
            web.prepend(el);
            underfoot = { el, key };
            el.getBoundingClientRect(); // start from dark, so that the light fades in
            el.classList.add('is-lit');
        }
    }

    // The strip drifts slowly, and waits while an idea is playing.
    const DRIFT = -14; // px per second
    let raf = 0;
    let last = 0;
    let pace = 0;
    const frame = now => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const resting = hot || drag || focus || !layer.classList.contains('is-done');
        pace += ((resting ? 0 : 1) - pace) * Math.min(1, dt * 4);
        let dx = DRIFT * pace * dt;
        if (focus) {
            dx += awayFromName(focus) * Math.min(1, dt * 4);
        } else if (!drag && Math.abs(glide) > 4) {
            dx += glide * dt;
            glide *= Math.exp(-dt * 3);
        }
        if (Math.abs(dx) > 0.001) {
            slide(dx);
        }
        tread();
        raf = requestAnimationFrame(frame);
    };
    const run = visible => {
        cancelAnimationFrame(raf);
        raf = 0;
        if (visible && !reduceMotion) {
            last = performance.now();
            raf = requestAnimationFrame(frame);
        }
    };

    // ---------- Reveal ----------
    const showAll = () => {
        layer.classList.remove('is-revealing');
        layer.classList.add('is-done');
        frags.forEach(el => el.classList.add('is-in'));
    };

    function reveal() {
        if (reduceMotion) {
            showAll();
            return;
        }
        layer.classList.add('is-revealing');
        // An idea answers the cursor as soon as the scan line has inked it in.
        items.forEach(({ el, delay }) => later(() => el.classList.add('is-ready'), delay + 300));
        later(showAll, SCAN_MS + 900);
    }

    // Once per visit, a short train of thought plays by itself: one idea, then
    // one it is linked to, then another.
    const THOUGHTS = 3;
    const thoughts = [];
    let preview = null;
    let previewed = reduceMotion;
    function endThought() {
        if (preview) {
            const item = preview;
            preview = null;
            item.el.classList.remove('is-active', 'is-preview');
            light(item, false);
        }
    }
    function stopPreview() {
        previewed = true;
        endThought();
    }
    function startPreview() {
        if (previewed || document.hidden || window.scrollY > hero.clientHeight / 3) {
            return;
        }
        const linked = (thoughts.at(-1)?.links || []).map(([, , other]) => other);
        // Start beside the name, with an idea that leads somewhere.
        const beside = item => width < 768 || Math.abs(item.x + offset) - item.w / 2 > width * 0.24;
        const leads = item => (item.links || []).some(([, , other]) => other.fade > 0.5);
        const fresh = item => item.fade > 0.5 && !thoughts.includes(item);
        const leadsOn = linked.filter(fresh);
        // Phones rarely have room for two linked ideas, so there any other one will do.
        const next = leadsOn.length || (thoughts.length && width >= 768) ? leadsOn : items.filter(item => beside(item) && fresh(item));
        const item = next.sort((a, b) => leads(b) - leads(a) || b.size - a.size)[0];
        if (!item) {
            return;
        }
        thoughts.push(item);
        preview = item;
        item.el.classList.add('is-active', 'is-preview');
        light(item, true);
        later(() => {
            if (preview === item) {
                endThought();
                if (thoughts.length < THOUGHTS) {
                    startPreview();
                }
            }
        }, 3800);
    }

    build();
    reveal();
    later(startPreview, SCAN_MS + 1500);
    new IntersectionObserver(entries => run(entries.at(-1).isIntersecting)).observe(hero);

    // A soft light follows the cursor.
    if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        const glow = document.createElement('div');
        glow.className = 'ink-glow';
        hero.prepend(glow);
        hero.addEventListener('pointermove', event => {
            const box = hero.getBoundingClientRect();
            glow.style.transform = `translate3d(${f(event.clientX - box.left)}px, ${f(event.clientY - box.top)}px, 0)`;
            glow.style.opacity = 1;
            cursor = event.pointerType === 'mouse' ? [event.clientX - box.left, event.clientY - box.top] : null;
        });
        hero.addEventListener('pointerleave', () => {
            glow.style.opacity = 0;
            cursor = null;
        });
    }

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (hero.clientWidth === width && hero.clientHeight === height) {
                return;
            }
            stopPreview();
            release();
            hot = null;
            hush();
            offset = 0;
            build();
            showAll();
        }, 150);
    });
})();
