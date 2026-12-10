// Track section starts, rather than intersection ratios: the collections are
// much taller than About, and native anchor scrolling stops below the navbar.
// Section positions are measured once and again only when the layout changes,
// so a scroll frame only compares numbers and never forces a style or layout
// pass. offsetTop ignores the reveal transform on sections not yet shown.
(() => {
    const navbar = document.getElementById('main-navbar');
    const entries = [...navbar.querySelectorAll('.nav-link[href^="#"]')]
        .map(link => ({ link, section: document.querySelector(link.getAttribute('href')), top: 0, margin: 0 }))
        .filter(entry => entry.section);
    let scheduled = false;
    let measured = false;
    let current = null;

    function pageTop(element) {
        let top = 0;
        for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
        return top;
    }

    function measure() {
        for (const entry of entries) {
            entry.top = pageTop(entry.section);
            entry.margin = parseFloat(getComputedStyle(entry.section).scrollMarginTop) || 0;
        }
        measured = true;
    }

    function update() {
        scheduled = false;
        if (!measured) measure();
        const scrollY = window.scrollY;
        let next = null;
        for (const entry of entries) {
            if (entry.top - scrollY <= entry.margin + 2) next = entry;
        }
        // Short final sections cannot always reach the top of the viewport.
        if (scrollY > 0 && scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
            next = entries.at(-1);
        }
        if (next === current) return;
        current = next;
        for (const entry of entries) {
            const active = entry === current;
            entry.link.classList.toggle('active', active);
            if (active) entry.link.setAttribute('aria-current', 'location');
            else entry.link.removeAttribute('aria-current');
        }
    }

    function schedule() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(update);
    }

    function remeasure() {
        measured = false;
        schedule();
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', remeasure);
    window.addEventListener('hashchange', schedule);
    window.addEventListener('pageshow', remeasure);
    new ResizeObserver(remeasure).observe(document.body);
    update();
})();
