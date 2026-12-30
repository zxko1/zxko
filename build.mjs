// Builds the static site into dist/. No dependencies: node build.mjs
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LIVE, SITE, SOON } from './src/site.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const out = new URL('./dist/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
cpSync(new URL('./src/assets/', import.meta.url), new URL('./assets/', out), { recursive: true });
cpSync(new URL('./src/js/', import.meta.url), new URL('./js/', out), { recursive: true });
cpSync(new URL('./src/style.css', import.meta.url), new URL('./style.css', out));

const css = createHash('sha256').update(read('./src/style.css')).digest('hex').slice(0, 8);
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const icon = (t, size) => `<img src="/assets/img/icons/${t.icon}.webp" width="${size}" height="${size}" alt="" loading="lazy">`;

const toolLinks = LIVE.map(t => `<a href="/${t.slug}">${t.name}</a>`).join('');

const blocks = {
  LIVE: LIVE.slice(1).map(t => `<a class="card px" href="/${t.slug}" style="--tint:${t.tint}"><img src="/assets/img/icons/${t.icon}.webp" width="150" height="150" alt=""><h2>${t.name}</h2><p>${t.line}</p></a>`).join('\n'),
  SOON: SOON.map(t => `<li class="px">${icon(t, 84)}<span>${esc(t.name)}</span><small>Soon</small></li>`).join('\n'),
};

function page(file) {
  const src = read(`./src/pages/${file}`);
  const [, head, bodySrc] = src.match(/^<!--(\{[\s\S]*?\})-->\n([\s\S]*)$/);
  const m = JSON.parse(head);
  const slug = file.replace('.html', '');
  const path = slug === 'index' ? '/' : `/${slug}`;
  const others = LIVE.filter(t => t.slug !== slug).map(t => `<a class="px" href="/${t.slug}">${icon(t, 56)}<span>${t.name}</span></a>`).join('');
  const body = bodySrc.replace('{{LIVE}}', blocks.LIVE).replace('{{SOON}}', blocks.SOON).replace('{{OTHERS}}', others);
  const ld = m.tool ? {
    '@context': 'https://schema.org', '@type': 'WebApplication', name: m.tool, url: SITE.url + path, description: m.description,
    applicationCategory: 'DesignApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  } : slug === 'index' ? { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.name, url: SITE.url } : null;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(m.title)}</title>
<meta name="description" content="${esc(m.description)}">
${m.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${SITE.url}${path}">`}
<meta property="og:title" content="${esc(m.title)}">
<meta property="og:description" content="${esc(m.description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:url" content="${SITE.url}${path}">
<meta property="og:image" content="${SITE.url}/assets/img/share.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#17324d">
<link rel="icon" href="/assets/img/logo.svg" type="image/svg+xml">
<link rel="icon" href="/assets/img/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/assets/img/icon-192.png">
<link rel="preload" href="/assets/fonts/jersey-10.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css?v=${css}">
${SITE.adsenseClient && !m.noindex ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE.adsenseClient}" crossorigin="anonymous"></script>\n` : ''}${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n` : ''}${m.script ? `<script type="module" src="/js/${m.script}"></script>\n` : ''}</head>
<body class="${m.class ?? 'doc'}">
<a class="skip" href="#main">Skip to content</a>
<div class="world" aria-hidden="true"><div class="sky"><i></i><i></i></div><div class="ground"></div></div>
<header class="wrap">
<a class="logo" href="/"><img src="/assets/img/logo.svg" width="46" height="46" alt="">${SITE.name}</a>
<nav aria-label="Main"><details><summary>Tools</summary><div class="px">${toolLinks}</div></details><a href="/guides">Guides</a><a class="wide" href="/about">About</a></nav>
</header>
<main id="main" class="wrap">
${body}</main>
<footer><div class="wrap"><nav aria-label="Footer"><a href="/guides">Guides</a><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>
<p>NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.</p></div></footer>
</body>
</html>
`;
  writeFileSync(new URL(file, out), html);
  return m.noindex ? null : path;
}

const paths = readdirSync(new URL('./src/pages/', import.meta.url)).filter(f => f.endsWith('.html')).map(page).filter(Boolean);
writeFileSync(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p => `<url><loc>${SITE.url}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(new URL('robots.txt', out), `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
writeFileSync(new URL('_headers', out), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n\n/assets/*\n  Cache-Control: public, max-age=604800\n\n/js/*\n  Cache-Control: no-cache\n`);
if (SITE.adsenseClient) writeFileSync(new URL('ads.txt', out), `google.com, ${SITE.adsenseClient.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
console.log(`Built ${paths.length} indexed pages into dist/`);
