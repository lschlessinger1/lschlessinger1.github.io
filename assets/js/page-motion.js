// Small touches of motion below the hero:
// - a gold rule draws under each section heading, and the nav highlight glides,
// - sections rise and fade in once as they scroll into view,
// - the Bayesian optimization path on the Automated model search cards draws itself,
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
        document.getElementById('navbarCollapse')?.addEventListener('menu:shown', () => {
            placed = false;
            move();
        });
        move();
    }

    // ---------- Model search: the Bayesian optimization path draws itself ----------
    // The thumbnail is the kernel grammar's model space (184 GP kernels fitted
    // to Mauna Loa CO₂, shaded by model evidence). The overlay replays the run
    // that searched it: each evaluated model gets a ring, an arc leads to the
    // next one the acquisition function picked, and a star marks the best
    // model found. Coordinates are pixels of the 720×486 thumbnail, from
    // tools/thumbnails/model_search.py.
    const SEARCH_NODES = [[322.7, 382.7, 7.3], [523.9, 55.2, 4.8], [400.3, 22.8, 4.8], [272.6, 456.0, 4.8], [536.7, 424.6, 4.8], [595.9, 101.1, 4.8], [619.1, 361.8, 4.8], [506.0, 438.4, 4.8], [605.5, 376.1, 4.8], [666.5, 237.4, 4.8], [367.7, 465.1, 4.8], [610.6, 115.0, 4.8], [554.9, 225.5, 7.3], [186.1, 426.0, 4.8], [165.1, 260.5, 7.3], [58.5, 283.3, 4.8], [564.9, 408.3, 4.8], [258.0, 33.5, 4.8]];
    // Control point and opacity of the arc from node i to node i + 1.
    const SEARCH_ARCS = [[391.7, 231.0, 0.25], [411.1, 141.0, 0.28], [348.2, 241.2, 0.32], [382.3, 341.6, 0.35], [463.2, 252.9, 0.38], [483.8, 237.2, 0.42], [461.3, 321.5, 0.45], [457.9, 325.1, 0.48], [498.0, 274.9, 0.52], [438.5, 297.1, 0.55], [424.6, 266.5, 0.58], [471.4, 206.6, 0.62], [365.2, 284.4, 0.65], [267.8, 293.1, 0.68], [235.9, 257.4, 0.72], [335.8, 294.4, 0.75], [385.7, 231.9, 0.78]];
    const SEARCH_BEST = 13;
    const ACCENT = '#e4572e';
    const el = (tag, attrs, parent) => {
        const node = document.createElementNS(SVG_NS, tag);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
        if (parent) {
            parent.appendChild(node);
        }
        return node;
    };

    function buildSearch() {
        // "slice" matches the image's object-fit: cover.
        const svg = el('svg', { viewBox: '0 0 720 486', preserveAspectRatio: 'xMidYMid slice', class: 'search-draw', 'aria-hidden': 'true', focusable: 'false' });
        const steps = [];
        SEARCH_NODES.forEach(([x, y, r], i) => {
            if (i > 0) {
                const [px, py] = SEARCH_NODES[i - 1];
                const [cx, cy, opacity] = SEARCH_ARCS[i - 1];
                steps.push(el('path', { class: 'search-arc', d: `M${px} ${py}Q${cx} ${cy} ${x} ${y}`, pathLength: 1, fill: 'none', stroke: ACCENT, 'stroke-width': 1.5, 'stroke-opacity': opacity }, svg));
            }
            const ring = el('circle', { class: 'search-node', cx: x, cy: y, r: r + 1, fill: 'none', stroke: ACCENT, 'stroke-width': 2.2 }, svg);
            ring.style.transformOrigin = `${x}px ${y}px`;
            steps.push(ring);
        });
        // A five-pointed star on the best model, once the search is done.
        const [sx, sy] = SEARCH_NODES[SEARCH_BEST];
        const points = Array.from({ length: 10 }, (_, k) => {
            const radius = k % 2 ? 5.6 : 14;
            const angle = -Math.PI / 2 + k * Math.PI / 5;
            return `${(sx + radius * Math.cos(angle)).toFixed(1)},${(sy + radius * Math.sin(angle)).toFixed(1)}`;
        }).join(' ');
        const star = el('polygon', { class: 'search-node search-star', points, fill: '#ffbf3c', stroke: '#14365c', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, svg);
        star.style.transformOrigin = `${sx}px ${sy}px`;
        steps.push(star);
        steps.forEach((step, i) => step.style.setProperty('--step', i));
        return svg;
    }

    const searchImages = [...document.querySelectorAll('img[src$="model-search-thumbnail.webp"]')];
    const searchObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Next frame, so the hidden start state paints before it animates.
                requestAnimationFrame(() => requestAnimationFrame(() => entry.target.classList.add('is-drawing')));
                searchObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });
    searchImages.forEach(img => {
        const media = img.closest('a');
        if (!media) {
            return;
        }
        const svg = buildSearch();
        media.classList.add('has-search-draw');
        media.appendChild(svg);
        searchObserver.observe(svg);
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
