// Hero "ink reveal": a scan line sweeps across the hero once on load and inks
// in faint equations and small drawings, the way an ink-detection model
// surfaces letters in the Herculaneum scrolls. Each nods to Lou's work and
// interests. Hover (or tap) one and it comes alive: drawings animate, and
// each equation turns into a small animation of what it describes. Purely decorative.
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

    // One seed per visit, so a resize lays out the same fragments again.
    const SEED = 1 + Math.floor(Math.random() * 2147483645);
    let seed = SEED;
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
    function makeFragment(kind, content) {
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
        el.append(art);
        const demo = kind !== 'drawing' && DEMOS[content];
        if (demo) {
            const box = document.createElement('div');
            box.className = 'ink-demo';
            box.innerHTML = svg(demo.w, demo.h, demo.draw(0));
            el.append(box);
            el.classList.add('has-demo');
            const target = box.firstChild;
            let raf = 0;
            let start = 0;
            const frame = now => {
                start = start || now;
                target.innerHTML = demo.draw(Math.max(0, now - start) / 1000);
                raf = requestAnimationFrame(frame);
            };
            hooks = {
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
                        }
                    }, 400);
                }
            };
            if (reduceMotion) {
                box.firstChild.innerHTML = demo.draw(demo.still ?? 2);
                hooks = null;
            }
        }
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
        seed = SEED;
        const scan = layer.querySelector('.ink-scan');
        layer.textContent = '';
        if (scan) {
            layer.appendChild(scan);
        }
        layer.classList.remove('is-done', 'is-revealing');
        const width = hero.clientWidth;
        const height = hero.clientHeight;
        const small = width < 576;
        const nDrawings = small ? 2 : 7;
        const nTexts = small ? 4 : Math.max(6, Math.round(width / 115));
        const nav = document.querySelector('.navbar');
        const topSafe = nav ? Math.max(0, nav.offsetHeight - hero.offsetTop) : 0;

        const pool = shuffle([
            ...shuffle(DRAWINGS).slice(0, nDrawings).map(([, fn]) => makeFragment('drawing', fn)),
            ...shuffle(TEXTS).slice(0, nTexts + 4).map(([kind, text]) => makeFragment(kind, text))
        ]);
        if (small) {
            // Few fit on a phone, so give the drawings first pick of the space.
            pool.sort((a, b) => b.classList.contains('ink-drawing') - a.classList.contains('ink-drawing'));
        }
        pool.forEach(el => layer.appendChild(el));
        // Reserve room for the hover demo, which is centred on the fragment.
        const sizes = pool.map(el => {
            const demo = el.querySelector('.ink-demo');
            const w = el.offsetWidth;
            const h = el.offsetHeight;
            return demo ? [w, h, Math.max(w, demo.offsetWidth), Math.max(h, demo.offsetHeight)] : [w, h, w, h];
        });

        const cols = small ? 2 : Math.max(4, Math.round(width / 210));
        const rows = 5;
        const cw = width / cols;
        const ch = (height - topSafe) / rows;
        // Keep clear of the name and tagline. Phones have only a narrow band above
        // and below them, so there the test is the text's own box, not an ellipse.
        const top = hero.getBoundingClientRect().top;
        const textTop = document.getElementById('full-name').getBoundingClientRect().top - top;
        const textBottom = document.getElementById('tagline').getBoundingClientRect().bottom - top;
        const inCenter = (x, y, w, h) => {
            if (small) {
                return y + h > textTop && y < textBottom + 4;
            }
            const cx = (x + w / 2 - width / 2) / (width * 0.32);
            const cy = (y + h / 2 - (textTop + textBottom) / 2) / (height * 0.3);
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
            const [tw, th, w, h] = sizes[i];
            const isDrawing = el.classList.contains('ink-drawing');
            if ((isDrawing && drawings >= nDrawings) || (!isDrawing && texts >= nTexts)) {
                el.remove();
                return;
            }
            for (let k = 0; k < cells.length; k++) {
                const [x0, y0] = cells[k];
                for (let tries = 0; tries < (small ? 24 : 8); tries++) {
                    const x = Math.min(width - w - 14, Math.max(14, x0 + rand() * Math.max(1, cw - w)));
                    const y = Math.min(height - h - 14, Math.max(topSafe + 12, y0 + rand() * Math.max(1, ch - h)));
                    if (inCenter(x, y, w, h)) {
                        continue;
                    }
                    const box = small ? [x - 8, y - 4, x + w + 8, y + h + 4] : [x - 18, y - 12, x + w + 18, y + h + 12];
                    if (boxes.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) {
                        continue;
                    }
                    boxes.push(box);
                    cells.splice(k, 1);
                    el.style.left = `${f(x + (w - tw) / 2)}px`;
                    el.style.top = `${f(y + (h - th) / 2)}px`;
                    // When the scan line (from -15% to 110% of the width) passes the centre.
                    const delay = SCAN_MS * ((x + w / 2) / width + 0.15) / 1.25;
                    el.style.setProperty('--d', `${Math.round(delay)}ms`);
                    // Parallax depth: drawings sit a little nearer than the text.
                    el.style.setProperty('--z', f((isDrawing ? 0.8 : 0.35) + rand() * 0.5));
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
                }, 4500);
            });
        });
    }

    layout();

    // The fragments drift a few pixels with the cursor, nearer ones further.
    if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        let px = 0;
        let py = 0;
        // The drift eases toward the cursor in one animation-frame loop that
        // stops once it settles. Each fragment gets an inline transform; a
        // custom property on the layer (or a CSS transition per fragment)
        // restyled every SVG and MathML node inside the fragments on each move.
        let cx = 0;
        let cy = 0;
        let raf = 0;
        let frags = [];
        const step = () => {
            cx += (px - cx) * 0.05;
            cy += (py - cy) * 0.05;
            const settled = Math.abs(px - cx) < 0.002 && Math.abs(py - cy) < 0.002;
            if (settled) {
                cx = px;
                cy = py;
            }
            for (const [frag, z] of frags) {
                frag.style.transform = `translate3d(${f(cx * z * -12)}px, ${f(cy * z * -8)}px, 0)`;
            }
            raf = settled ? 0 : requestAnimationFrame(step);
        };
        const aim = (x, y) => {
            px = x;
            py = y;
            if (!raf) {
                frags = [...layer.querySelectorAll('.ink-frag')].map(frag => [frag, parseFloat(frag.style.getPropertyValue('--z')) || 0.5]);
                raf = requestAnimationFrame(step);
            }
        };
        hero.addEventListener('pointermove', event => {
            const box = hero.getBoundingClientRect();
            aim((event.clientX - box.left) / box.width * 2 - 1, (event.clientY - box.top) / box.height * 2 - 1);
        });
        hero.addEventListener('pointerleave', () => aim(0, 0));
    }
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
