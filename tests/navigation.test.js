const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'main.js'), 'utf8');

class FakeElement extends EventTarget {
    constructor(classes = []) {
        super();
        this.classes = new Set(classes);
        this.attributes = {};
        this.style = {};
        this.classList = {
            add: (...names) => names.forEach(name => this.classes.add(name)),
            remove: (...names) => names.forEach(name => this.classes.delete(name)),
            contains: name => this.classes.has(name)
        };
    }
    getAttribute(name) { return this.attributes[name] ?? null; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
}

function bootMenu({ duration = '0.35s' } = {}) {
    const menu = new FakeElement(['collapse', 'navbar-collapse']);
    menu.scrollHeight = 240;
    Object.defineProperty(menu, 'offsetHeight', { get: () => parseFloat(menu.style.height) || 0 });
    menu.getBoundingClientRect = () => ({ height: menu.classes.has('show') ? 240 : parseFloat(menu.style.height) || 0 });
    const toggle = new FakeElement(['navbar-toggler']);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus = () => { document.activeElement = toggle; };
    const link = new FakeElement();
    link.closest = selector => (selector === 'a[href^="#"]' ? link : null);
    const other = new FakeElement();
    other.closest = () => null;
    menu.contains = element => element === link;
    let shown = 0;
    menu.addEventListener('menu:shown', () => { shown += 1; });

    const listeners = {};
    const document = {
        activeElement: null,
        addEventListener(name, listener) {
            if (name === 'DOMContentLoaded') listener();
            else listeners[name] = listener;
        },
        getElementById: id => ({ navbarCollapse: menu, 'copyright-year': { textContent: '' } })[id] ?? null,
        querySelector(selector) {
            assert.equal(selector, '[aria-controls="navbarCollapse"]');
            return toggle;
        }
    };
    const timers = [];
    vm.runInNewContext(SOURCE, {
        Date, document, Element: FakeElement, Event,
        getComputedStyle: () => ({ transitionDuration: duration }),
        setTimeout: fn => { timers.push(fn); return timers.length; },
        clearTimeout: () => {}
    });

    const endTransition = () => {
        const event = new Event('transitionend');
        event.propertyName = 'height';
        Object.defineProperty(event, 'target', { value: menu });
        menu.dispatchEvent(event);
    };
    const tap = target => {
        const event = new Event('click', { cancelable: true });
        Object.defineProperty(event, 'target', { value: target });
        menu.dispatchEvent(event);
        return event.defaultPrevented;
    };
    return {
        menu, toggle, link, other, endTransition, tap,
        focus: element => { document.activeElement = element; },
        focused: () => document.activeElement,
        press: key => listeners.keydown({ key }),
        shown: () => shown,
        state: () => [...menu.classes].filter(name => ['collapse', 'collapsing', 'show'].includes(name)).sort().join(' ')
    };
}

test('the toggle opens the menu with a height transition and closes it again', () => {
    const nav = bootMenu();
    nav.toggle.dispatchEvent(new Event('click'));
    assert.equal(nav.toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(nav.state(), 'collapsing');
    assert.equal(nav.menu.style.height, '240px');
    nav.endTransition();
    assert.equal(nav.state(), 'collapse show');
    assert.equal(nav.menu.style.height, '');
    assert.equal(nav.shown(), 1);

    nav.toggle.dispatchEvent(new Event('click'));
    assert.equal(nav.toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(nav.state(), 'collapsing');
    assert.equal(nav.menu.style.height, '0px');
    nav.endTransition();
    assert.equal(nav.state(), 'collapse');
});

test('picking a section closes an open menu without suppressing native fragment navigation', () => {
    const nav = bootMenu();
    nav.toggle.dispatchEvent(new Event('click'));
    nav.endTransition();
    assert.equal(nav.tap(nav.link), false);
    assert.equal(nav.toggle.getAttribute('aria-expanded'), 'false');
    nav.endTransition();
    assert.equal(nav.state(), 'collapse');
});

test('picking a section while the menu is still opening closes it', () => {
    const nav = bootMenu();
    nav.toggle.dispatchEvent(new Event('click'));
    nav.tap(nav.link);
    nav.endTransition();
    assert.equal(nav.state(), 'collapse');
    assert.equal(nav.toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(nav.shown(), 0);
});

test('clicks outside section links and taps on a closed menu change nothing', () => {
    const nav = bootMenu();
    nav.tap(nav.link);
    assert.equal(nav.state(), 'collapse');
    nav.toggle.dispatchEvent(new Event('click'));
    nav.endTransition();
    nav.tap(nav.other);
    assert.equal(nav.state(), 'collapse show');
});

test('with reduced motion the menu opens and closes at once', () => {
    const nav = bootMenu({ duration: '0s' });
    nav.toggle.dispatchEvent(new Event('click'));
    assert.equal(nav.state(), 'collapse show');
    assert.equal(nav.shown(), 1);
    nav.toggle.dispatchEvent(new Event('click'));
    assert.equal(nav.state(), 'collapse');
});

test('Escape closes an open menu and moves focus out of it', () => {
    const nav = bootMenu({ duration: '0s' });
    nav.press('Escape');
    assert.equal(nav.focused(), null);
    nav.toggle.dispatchEvent(new Event('click'));
    nav.focus(nav.link);
    nav.press('a');
    assert.equal(nav.state(), 'collapse show');
    nav.press('Escape');
    assert.equal(nav.state(), 'collapse');
    assert.equal(nav.toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(nav.focused(), nav.toggle);
});

test('Escape leaves focus alone when it is outside the menu', () => {
    const nav = bootMenu({ duration: '0s' });
    nav.toggle.dispatchEvent(new Event('click'));
    nav.focus(nav.other);
    nav.press('Escape');
    assert.equal(nav.state(), 'collapse');
    assert.equal(nav.focused(), nav.other);
});
