// Set the copyright year and run the mobile menu.
// Project and research cards are pre-rendered into index.html at build time
// (see tools/build-content.js), so there is no client-side data fetching here.
//
// The menu reproduces Bootstrap's Collapse with its own CSS classes
// (.collapse, .collapsing, .show) so the site needs no Bootstrap JavaScript:
// the toggle opens and closes it with the same height animation, and picking
// a section closes it without getting in the way of native fragment
// navigation. It dispatches "menu:shown" once fully open.

document.addEventListener('DOMContentLoaded', () => {
    const yearEl = document.getElementById('copyright-year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    const menu = document.getElementById('navbarCollapse');
    const toggle = document.querySelector('[aria-controls="navbarCollapse"]');
    if (!menu || !toggle) return;

    let cancel = null;

    // Run the height transition from `from` to `to`, then settle into `done`.
    // `to` of null means the menu's full height, measured once it is laid
    // out. A new transition replaces one still running, which never settles.
    function animate(from, toHeight, done) {
        cancel?.();
        menu.classList.remove('collapse', 'show');
        menu.classList.add('collapsing');
        menu.style.height = `${from}px`;
        const to = toHeight ?? menu.scrollHeight;
        void menu.offsetHeight; // start the transition from `from`
        menu.style.height = `${to}px`;
        let timer;
        const stop = () => {
            clearTimeout(timer);
            menu.removeEventListener('transitionend', onEnd);
            cancel = null;
        };
        const end = () => {
            stop();
            menu.classList.remove('collapsing');
            menu.style.height = '';
            done();
        };
        const onEnd = event => {
            if (event.target === menu && event.propertyName === 'height') end();
        };
        cancel = stop;
        const duration = parseFloat(getComputedStyle(menu).transitionDuration) || 0;
        if (duration === 0 || from === to) {
            end();
            return;
        }
        menu.addEventListener('transitionend', onEnd);
        timer = setTimeout(end, duration * 1000 + 50); // in case transitionend never fires
    }

    function isOpen() {
        return toggle.getAttribute('aria-expanded') === 'true';
    }

    function open() {
        if (isOpen()) return;
        toggle.setAttribute('aria-expanded', 'true');
        toggle.classList.remove('collapsed');
        animate(menu.classList.contains('collapsing') ? menu.offsetHeight : 0, null, () => {
            menu.classList.add('collapse', 'show');
            menu.dispatchEvent(new Event('menu:shown'));
        });
    }

    function close() {
        if (!isOpen()) return;
        toggle.setAttribute('aria-expanded', 'false');
        toggle.classList.add('collapsed');
        animate(menu.getBoundingClientRect().height, 0, () => menu.classList.add('collapse'));
    }

    toggle.addEventListener('click', () => (isOpen() ? close() : open()));

    // Let native fragment navigation manage focus, history, and reduced
    // motion; only close the menu (even mid-opening) after a section is picked.
    menu.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        if (event.target.closest('a[href^="#"]')) close();
    });

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !isOpen()) return;
        // Do not leave focus on a link that is about to be hidden.
        if (menu.contains(document.activeElement)) toggle.focus();
        close();
    });
});
