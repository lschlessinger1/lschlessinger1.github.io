// Small touches of motion below the hero:
// - a gold rule draws under each section heading, and the nav highlight glides,
// - sections rise and fade in once as they scroll into view,
// - the kernel tree on the Automated model search cards draws itself,
// - a scan line inks in the letters on the Vesuvius scroll image,
// - a ping-pong ball bounces across the footer (click the © line for another),
// - card hover effects pause while the page is scrolling (cards stay clickable).
// Everything is skipped when the visitor prefers reduced motion.
(() => {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) {
        return;
    }
    const SVG_NS = 'http://www.w3.org/2000/svg';

    // ---------- No hover effects mid-scroll ----------
    // Cards slide under a resting cursor while the page scrolls; each one
    // would lift, cast a shadow and zoom its image for a frame or two. Hold
    // back those hover styles until scrolling stops (see .is-scrolling in
    // portfolio.css); clicks still reach the cards.
    const root = document.documentElement;
    let scrollTimer = 0;
    window.addEventListener('scroll', () => {
        if (!scrollTimer) {
            root.classList.add('is-scrolling');
        }
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
            scrollTimer = 0;
            root.classList.remove('is-scrolling');
        }, 150);
    }, { passive: true });

    // ---------- Sections fade in ----------
    const sections = [...document.querySelectorAll('main > section:not(#intro-section)')];
    const sectionObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                sectionObserver.unobserve(entry.target);
            }
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    sections.forEach(section => {
        const box = section.getBoundingClientRect();
        // Sections already on screen (or above it, after a deep link) stay put.
        if (box.top < window.innerHeight * 0.92) {
            return;
        }
        section.classList.add('reveal-on-scroll');
        sectionObserver.observe(section);
    });

    // ---------- A gold rule draws under each section heading ----------
    const headingObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('rule-drawn');
                headingObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 1 });
    document.querySelectorAll('#main-content section h2').forEach(h2 => {
        h2.classList.add('rule-ready');
        headingObserver.observe(h2);
    });

    // ---------- The nav highlight glides between sections ----------
    const nav = document.querySelector('.navbar-nav');
    if (nav) {
        const links = [...nav.querySelectorAll('.nav-link')];
        const pill = document.createElement('li');
        pill.className = 'nav-pill';
        pill.setAttribute('aria-hidden', 'true');
        nav.prepend(pill);
        nav.classList.add('has-pill');
        let placed = false;
        const move = () => {
            const active = links.find(link => link.classList.contains('active'));
            if (!active || !active.offsetWidth) {
                pill.style.opacity = '0';
                return;
            }
            if (!placed) {
                pill.style.transition = 'none';
            }
            const item = active.parentElement;
            pill.style.width = `${item.offsetWidth}px`;
            pill.style.height = `${item.offsetHeight}px`;
            pill.style.transform = `translate(${item.offsetLeft}px, ${item.offsetTop}px)`;
            pill.style.opacity = '1';
            if (!placed) {
                pill.getBoundingClientRect();
                pill.style.transition = '';
                placed = true;
            }
        };
        const watcher = new MutationObserver(move);
        links.forEach(link => watcher.observe(link, { attributes: true, attributeFilter: ['class'] }));
        window.addEventListener('resize', move);
        document.getElementById('navbarCollapse')?.addEventListener('shown.bs.collapse', () => {
            placed = false;
            move();
        });
        move();
    }

    // ---------- The model-search tree draws itself ----------
    // A vector copy of kernel_encoding_example.png (same 708×783 canvas), so it
    // sits exactly over the image: (RQ₁ × SE₂) + SE₁.
    const TREE = {
        nodes: [
            { shape: 'ellipse', cx: 428.5, cy: 91, label: '+' },
            { shape: 'ellipse', cx: 278.5, cy: 391, label: '×' },
            { shape: 'rect', x: 465, y: 315, label: 'SE', sub: '1' },
            { shape: 'rect', x: 15, y: 615, label: 'RQ', sub: '1' },
            { shape: 'rect', x: 315, y: 615, label: 'SE', sub: '2' }
        ],
        // [from, to, start, arrow tip]
        edges: [
            [0, 1, [394, 165], [313, 322]],
            [0, 2, [463, 165], [543, 319]],
            [1, 3, [244, 465], [165, 619]],
            [1, 4, [313, 465], [393, 619]]
        ]
    };
    const el = (tag, attrs, parent) => {
        const node = document.createElementNS(SVG_NS, tag);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
        if (parent) {
            parent.appendChild(node);
        }
        return node;
    };

    function buildTree() {
        const svg = el('svg', { viewBox: '0 0 708 783', class: 'tree-draw', 'aria-hidden': 'true', focusable: 'false' });
        el('rect', { width: 708, height: 783, fill: '#fff' }, svg);
        const nodes = TREE.nodes.map(n => {
            const g = el('g', { class: 'tree-node' }, svg);
            const cx = n.shape === 'ellipse' ? n.cx : n.x + 114;
            const cy = n.shape === 'ellipse' ? n.cy : n.y + 76;
            g.style.transformOrigin = `${cx}px ${cy}px`;
            if (n.shape === 'ellipse') {
                el('ellipse', { cx, cy, rx: 113.5, ry: 76, fill: '#b1dfed' }, g);
            } else {
                el('rect', { x: n.x, y: n.y, width: 228, height: 153, fill: '#b1dfed' }, g);
            }
            const text = el('text', { x: cx, y: cy + 15, 'text-anchor': 'middle', 'font-family': 'Times New Roman, Times, serif', 'font-size': 44, fill: '#000' }, g);
            text.textContent = n.label;
            if (n.sub) {
                const sub = el('tspan', { 'font-size': 28, dy: 10 }, text);
                sub.textContent = n.sub;
            }
            return g;
        });
        const edges = TREE.edges.map(([, , [x0, y0], [x1, y1]]) => {
            const g = el('g', { class: 'tree-edge' }, svg);
            const ang = Math.atan2(y1 - y0, x1 - x0);
            const bx = x1 - 30 * Math.cos(ang);
            const by = y1 - 30 * Math.sin(ang);
            const line = el('path', { d: `M${x0} ${y0}L${bx.toFixed(1)} ${by.toFixed(1)}`, stroke: '#000', 'stroke-width': 3.2, fill: 'none' }, g);
            const len = Math.hypot(bx - x0, by - y0);
            line.style.strokeDasharray = `${len}`;
            line.style.strokeDashoffset = `${len}`;
            const nx = -Math.sin(ang) * 13;
            const ny = Math.cos(ang) * 13;
            el('path', { class: 'tree-head', d: `M${x1} ${y1}L${(bx + nx).toFixed(1)} ${(by + ny).toFixed(1)}L${(bx - nx).toFixed(1)} ${(by - ny).toFixed(1)}Z`, fill: '#000' }, g);
            return g;
        });
        // Root first, then each edge followed by the node it reaches.
        const steps = [nodes[0]];
        TREE.edges.forEach(([, to], i) => steps.push(edges[i], nodes[to]));
        steps.forEach((step, i) => step.style.setProperty('--step', i));
        return svg;
    }

    const treeImages = [...document.querySelectorAll('img[src$="kernel_encoding_example.png"]')];
    const treeObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Next frame, so the hidden start state paints before it animates.
                requestAnimationFrame(() => requestAnimationFrame(() => entry.target.classList.add('is-drawing')));
                treeObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });
    treeImages.forEach(img => {
        const media = img.closest('a');
        if (!media) {
            return;
        }
        const svg = buildTree();
        svg.style.padding = getComputedStyle(img).padding;
        media.classList.add('has-tree-draw');
        media.appendChild(svg);
        treeObserver.observe(svg);
    });

    // ---------- Vesuvius: a scan line inks in the letters ----------
    // The scroll image starts as dark, unread papyrus. When it comes into view
    // a scan line sweeps across it and the detected ink appears behind it.
    const scanObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                requestAnimationFrame(() => requestAnimationFrame(() => entry.target.classList.add('is-scanning')));
                scanObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.55 });
    document.querySelectorAll('.result-scroll').forEach(media => {
        const cover = document.createElement('span');
        cover.className = 'scan-cover';
        cover.setAttribute('aria-hidden', 'true');
        const beam = document.createElement('span');
        beam.className = 'scan-beam';
        beam.setAttribute('aria-hidden', 'true');
        media.classList.add('has-scan');
        media.append(cover, beam);
        scanObserver.observe(media);
    });

    // ---------- Ping-pong easter egg ----------
    const footer = document.querySelector('.footer');
    const copyright = footer && footer.querySelector('p');
    if (!footer || !copyright || !footer.animate) {
        return;
    }
    let rallying = false;
    function rally() {
        if (rallying) {
            return;
        }
        rallying = true;
        const width = footer.clientWidth;
        // The footer can run past the bottom of the page, so bounce on the © line.
        const floor = Math.min(footer.clientHeight, copyright.offsetTop + copyright.offsetHeight) - 8;
        const ball = document.createElement('span');
        ball.className = 'pong-ball';
        ball.setAttribute('aria-hidden', 'true');
        const shadow = document.createElement('span');
        shadow.className = 'pong-shadow';
        shadow.setAttribute('aria-hidden', 'true');
        footer.append(shadow, ball);
        const leftToRight = Math.random() < 0.5;
        const bounces = 4;
        const frames = [];
        const shadowFrames = [];
        const N = 120;
        for (let i = 0; i <= N; i++) {
            const p = i / N;
            const x = -20 + p * (width + 40);
            const phase = (p * bounces) % 1;
            const height = floor * 0.75 * Math.pow(0.82, Math.floor(p * bounces));
            const y = floor - 4 * height * phase * (1 - phase);
            const px = leftToRight ? x : width - x;
            frames.push({ transform: `translate(${px.toFixed(1)}px, ${y.toFixed(1)}px)`, offset: p });
            const lift = (floor - y) / floor;
            shadowFrames.push({ transform: `translate(${px.toFixed(1)}px, ${floor + 5}px) scale(${(1 - lift * 0.6).toFixed(2)})`, opacity: (0.45 - lift * 0.35).toFixed(2), offset: p });
        }
        const timing = { duration: 2600, easing: 'linear', fill: 'forwards' };
        shadow.animate(shadowFrames, timing);
        ball.animate(frames, timing).finished.then(() => {
            ball.remove();
            shadow.remove();
            rallying = false;
        });
    }
    copyright.classList.add('pong-serve');
    copyright.addEventListener('click', rally);
    const footerObserver = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) {
            footerObserver.disconnect();
            setTimeout(rally, 400);
        }
    }, { threshold: 0.9 });
    footerObserver.observe(footer);
})();
