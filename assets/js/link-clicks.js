// Count clicks on links that leave the page as GoatCounter events, so the
// dashboard shows which projects, papers and profiles visitors open. Events
// are named "click: host/path"; the email link is counted as "click: email".
// Does nothing if count.js was blocked or has not loaded yet.

function countLinkClick(event) {
    if (event.type === 'auxclick' && event.button !== 1) return; // middle click only
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a[href^="http"], a[href^="mailto:"]');
    if (!link) return;
    const name = link.protocol === 'mailto:'
        ? 'email'
        : link.host.replace(/^www\./, '') + link.pathname.replace(/\/$/, '');
    window.goatcounter?.count?.({ path: `click: ${name}`, title: name, event: true });
}

document.addEventListener('click', countLinkClick);
document.addEventListener('auxclick', countLinkClick);
