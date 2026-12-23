#!/usr/bin/env node
/*
 * Pre-render the project and research cards from their JSON sources into
 * static HTML inside index.html, and emit JSON-LD structured data for each
 * work. Generated content lives between marker comments
 * (<!-- build:<type>:start --> ... <!-- build:<type>:end -->) so the script
 * is idempotent: re-running replaces the content between the markers.
 *
 * It also writes llms.txt (https://llmstxt.org/), a Markdown summary for
 * language models built from the same JSON plus the Person JSON-LD in
 * index.html.
 *
 * Run `npm run build` after editing assets/data/*.json. CI fails if the
 * committed index.html, llms.txt, or sitemap.xml is out of sync (see ci.yml).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const INDEX = path.join(ROOT, 'index.html');
const LLMS = path.join(ROOT, 'llms.txt');
const SITEMAP = path.join(ROOT, 'sitemap.xml');
const { thumbnailSource, VARIANT_WIDTHS, variantPath, viewerPath } = require('./responsive-images');
// Rendered slot widths (see assets/css/portfolio.css): featured cards are a
// third of the container on desktop, 36% beside the text on tablets and full
// width on phones; compact row thumbnails are 176px (112px on phones).
const SIZES = {
    featured: '(min-width: 992px) 360px, (min-width: 576px) 36vw, 100vw',
    'work-row': '(max-width: 575px) 112px, 176px'
};
const SITE = 'https://louschlessinger.com/';
const PERSON_ID = 'https://louschlessinger.com/#person';

const SOURCES = [
    { type: 'research', json: path.join(ROOT, 'assets', 'data', 'research.json') },
    { type: 'projects', json: path.join(ROOT, 'assets', 'data', 'projects.json') }
];

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// URL-encode (mirrors the client's encodeURI) then make it attribute-safe.
function attrUrl(value) {
    return escapeHtml(encodeURI(String(value)));
}

// PNG/JPG sources have a same-basename .webp sibling (see generate-webp.js).
function webpVariant(src) {
    return /\.(png|jpe?g)$/i.test(src) ? src.replace(/\.(png|jpe?g)$/i, '.webp') : null;
}

function indent(block, spaces) {
    const pad = ' '.repeat(spaces);
    return block.split('\n').map(line => (line.length ? pad + line : line)).join('\n');
}

function isValid(item) {
    return Boolean(item && item.title && item.description && item.imgSrc && item.link && item.linkText);
}

function renderMedia(item, prefix) {
    const title = escapeHtml(item.title);
    const alt = escapeHtml(item.imgAlt || item.title);
    const src = attrUrl(item.imgSrc);
    // SVG <image> crops fetched full originals immediately. Real thumbnails
    // support native lazy loading and leave the original for enlargement only.
    if (item.thumbnailCrop && !item.thumbnailSrc) throw new Error(`Missing thumbnail for ${item.title}`);
    const thumbnail = item.thumbnailSrc || item.imgSrc;
    if (!fs.existsSync(path.join(ROOT, thumbnail))) throw new Error(`Missing image: ${thumbnail}`);
    // Prefer the 360/720px WebP variants (tools/generate-responsive-thumbnails.js)
    // so compact rows never download a full-size figure.
    const sizes = SIZES[prefix];
    const base = thumbnailSource(item, ROOT);
    const variants = base ? VARIANT_WIDTHS.map(width => [variantPath(base, width), width]) : [];
    let source;
    if (variants.length && variants.every(([file]) => fs.existsSync(path.join(ROOT, file)))) {
        const srcset = variants.map(([file, width]) => `${attrUrl(file)} ${width}w`).join(', ');
        source = `<source srcset="${srcset}" sizes="${sizes}" type="image/webp">`;
    } else {
        const webp = webpVariant(thumbnail);
        source = webp && fs.existsSync(path.join(ROOT, webp))
            ? `<source srcset="${attrUrl(webp)}" type="image/webp">` : '';
    }
    const visual = `<picture>${source}<img src="${attrUrl(thumbnail)}" alt="${alt}" width="600" height="340" loading="lazy" decoding="async"></picture>`;
    // The viewer loads a web-sized copy; the link still opens the original.
    const view = viewerPath(item.imgSrc);
    const viewAttr = view && fs.existsSync(path.join(ROOT, view)) ? ` data-view-src="${attrUrl(view)}"` : '';
    return `<a class="${prefix}-media result-image ${escapeHtml(item.imageClass || '')}" href="${src}" data-image${viewAttr} data-title="${title}" data-alt="${alt}" aria-label="Enlarge image: ${title}">${visual}<span class="enlarge-image" aria-hidden="true">Enlarge</span></a>`;
}

// "With A, B and C", or nothing for solo work.
function creditLine(item) {
    const names = item.coauthors || [];
    if (!names.length) return '';
    const last = names.at(-1);
    return `With ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${last}` : last}`;
}

function renderCredit(item) {
    const credit = creditLine(item);
    return credit ? `\n        <p class="work-credit">${escapeHtml(credit)}</p>` : '';
}

// Selected work: a large card with its own featured description.
function renderFeatured(item) {
    return `<article class="featured-card">
    ${renderMedia(item, 'featured')}
    <div class="featured-body">
        <h3>${escapeHtml(item.title)}</h3>
        <p class="featured-description">${escapeHtml(item.featured.description)}</p>${renderCredit(item)}
        <a class="featured-action" href="${attrUrl(item.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.featured.linkText)}<span class="visually-hidden">: ${escapeHtml(item.title)} (opens in a new tab)</span></a>
    </div>
</article>`;
}

// Research and Projects: a compact row for every work, with its year.
function renderRow(item, level = 3) {
    const id = item.id ? ` id="${escapeHtml(item.id)}"` : '';
    const badges = [
        item.year ? `<span class="work-year">${escapeHtml(item.year)}</span>` : '',
        item.award ? `<span class="work-award">${escapeHtml(item.award)}</span>` : '',
        item.featured ? '<span class="work-tag">Featured</span>' : ''
    ].join('');
    return `<article class="work-row"${id}>
    ${renderMedia(item, 'work-row')}
    <div class="work-row-body">
        <h${level}>${escapeHtml(item.title)}</h${level}>
        <div class="work-meta">${badges}</div>
        <p class="work-row-description">${escapeHtml(item.description)}</p>${renderCredit(item)}
        <a class="collection-action" href="${attrUrl(item.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.linkText)}<span class="visually-hidden">: ${escapeHtml(item.title)} (opens in a new tab)</span></a>
    </div>
</article>`;
}

// Projects split into recent work and earlier (student-era) work.
const RECENT_SINCE = 2020;
function renderProjectGroups(items) {
    const groups = [
        ['Recent', items.filter(item => item.year >= RECENT_SINCE)],
        ['Earlier', items.filter(item => !(item.year >= RECENT_SINCE))]
    ].filter(([, group]) => group.length);
    return groups.map(([label, group]) => {
        const years = group.map(item => item.year).filter(Boolean);
        const span = years.length ? ` <span class="work-group-years">${Math.min(...years)}–${Math.max(...years)}</span>` : '';
        return `<div class="work-group">
    <h3 class="work-group-heading">${label}${span}</h3>
    <div class="work-list">
${indent(group.map(item => renderRow(item, 4)).join('\n'), 8)}
    </div>
</div>`;
    }).join('\n');
}

// Map a work's link to a schema.org type: papers (.pdf) -> ScholarlyArticle,
// code hosts -> SoftwareSourceCode, everything else -> CreativeWork.
function workType(link) {
    if (/\.pdf(?:$|[?#])/i.test(link)) return 'ScholarlyArticle';
    if (/^https?:\/\/(www\.)?github\.com\//i.test(link) || /^https?:\/\/huggingface\.co\//i.test(link)) {
        return 'SoftwareSourceCode';
    }
    return 'CreativeWork';
}

// JSON-LD @graph of every work, each authored by the Person entity (#person)
// and any co-authors.
function renderWorksJsonLd(items) {
    const graph = items.filter(isValid).map(item => ({
        '@type': item.schemaType || workType(item.link),
        '@id': SITE + '#' + item.id,
        name: item.title,
        description: item.description,
        url: item.link,
        image: SITE + item.imgSrc,
        ...(item.year ? { dateCreated: String(item.year) } : {}),
        author: item.coauthors?.length
            ? [{ '@id': PERSON_ID }, ...item.coauthors.map(name => ({ '@type': 'Person', name }))]
            : { '@id': PERSON_ID }
    }));
    // Escape "<" so nothing in the data can break out of the <script> element.
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 4)
        .replace(/</g, '\\u003c');
    return `<script type="application/ld+json">\n${json}\n</script>`;
}

// Include the live project demos hosted on this domain as well as the home
// page. Do not invent modification dates for separately maintained demos.
function renderSitemap(items) {
    const urls = new Set([SITE]);
    for (const item of items.filter(isValid)) {
        const url = new URL(item.link);
        if (url.origin === new URL(SITE).origin) {
            url.hash = '';
            urls.add(url.href);
        }
    }
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        [...urls].map(url => `  <url><loc>${escapeHtml(url)}</loc></url>`).join('\n') +
        '\n</urlset>\n';
}

const PROFILE_LABELS = {
    'github.com': 'GitHub',
    'www.linkedin.com': 'LinkedIn',
    'huggingface.co': 'Hugging Face',
    'scholar.google.com': 'Google Scholar',
    'www.kaggle.com': 'Kaggle',
    'x.com': 'X'
};

// The hand-written ProfilePage JSON-LD in <head> (mainEntity: Person) is the
// source for the bio and profiles.
function readPerson(html) {
    const blocks = html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
    for (const [, json] of blocks) {
        const data = JSON.parse(json);
        if (data['@type'] === 'ProfilePage' && data.mainEntity?.['@type'] === 'Person') return data.mainEntity;
    }
    throw new Error('Missing Person JSON-LD in index.html');
}

function markdownLink(label, url) {
    return `[${String(label).replace(/[[\]]/g, '\\$&')}](${encodeURI(String(url))})`;
}

function renderLlmsTxt(person, sections) {
    const lines = [
        `# ${person.name}`,
        '',
        `> ${person.description}`,
        '',
        `- Also known as: ${person.alternateName.join(', ')}`,
        `- Role: ${person.jobTitle}`,
        `- Education: ${person.alumniOf.name}`,
        '',
        `This file summarizes ${person.url} for language models and AI agents. ` +
            'The home page carries the same information as schema.org JSON-LD.'
    ];
    for (const { heading, items } of sections) {
        lines.push('', `## ${heading}`, '');
        lines.push(...items.filter(isValid).map(item => `- ${markdownLink(item.title, item.link)}: ${item.description}${item.coauthors ? ` ${creditLine(item)}.` : ''}`));
    }
    lines.push('', '## Profiles and contact', '');
    lines.push(`- ${markdownLink('Website', person.url)}`);
    for (const url of person.sameAs) {
        lines.push(`- ${markdownLink(PROFILE_LABELS[new URL(url).hostname] || new URL(url).hostname, url)}`);
    }
    if (person.email) lines.push(`- ${markdownLink('Email', `mailto:${person.email}`)}`);
    return lines.join('\n') + '\n';
}

function inject(html, type, rendered, eol, indentSpaces = 16) {
    const start = `<!-- build:${type}:start -->`;
    const end = `<!-- build:${type}:end -->`;
    const re = new RegExp(`(${start})[\\s\\S]*?(${end})`);
    if (!re.test(html)) {
        throw new Error(`Missing "${start} ... ${end}" markers in index.html`);
    }
    const pad = ' '.repeat(indentSpaces);
    const body = indent(rendered, indentSpaces).split('\n').join(eol);
    // Function replacement avoids `$` in content being treated as a token.
    return html.replace(re, (match, openMarker) => `${openMarker}${eol}${body}${eol}${pad}${end}`);
}

function main() {
    let html = fs.readFileSync(INDEX, 'utf8');
    const eol = html.includes('\r\n') ? '\r\n' : '\n';
    const allWorks = [];
    const llmsSections = [];

    for (const { type, json } of SOURCES) {
        const data = JSON.parse(fs.readFileSync(json, 'utf8'));
        if (!Array.isArray(data)) {
            throw new Error(`Expected an array in ${path.relative(ROOT, json)}`);
        }
        const skipped = data.length - data.filter(isValid).length;
        if (skipped > 0) {
            console.warn(`Skipped ${skipped} invalid ${type} entr${skipped === 1 ? 'y' : 'ies'} (missing required fields)`);
        }
        const valid = data.filter(isValid);
        const rendered = type === 'projects' ? renderProjectGroups(valid) : valid.map(item => renderRow(item)).join('\n');
        html = inject(html, type, rendered, eol);
        allWorks.push(...data);
        llmsSections.push({ heading: type[0].toUpperCase() + type.slice(1), items: data });
    }

    const ids = allWorks.filter(isValid).map(item => item.id);
    if (ids.some(id => !/^[a-z][a-z0-9-]*$/.test(id || '')) || new Set(ids).size !== ids.length) {
        throw new Error('Each work needs a unique, stable, lowercase id');
    }
    const featured = allWorks.filter(item => item.featured).sort((a, b) => (a.featured.rank ?? 99) - (b.featured.rank ?? 99));
    html = inject(html, 'selected', featured.map(renderFeatured).join('\n'), eol);
    html = inject(html, 'works-jsonld', renderWorksJsonLd(allWorks), eol, 8);

    fs.writeFileSync(INDEX, html);
    fs.writeFileSync(LLMS, renderLlmsTxt(readPerson(html), llmsSections));
    fs.writeFileSync(SITEMAP, renderSitemap(allWorks));
    console.log('Rendered cards, structured data, llms.txt, and sitemap.xml');
}

main();
