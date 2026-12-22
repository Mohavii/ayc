// club-shell.js
// What the club pages share with the national site: the header, menu, footer
// and icons (copied from public/rejoindre.html at build time, so changing the
// menu there updates the club pages on the next build), the <head>, and the
// map of Tunisia. Used by render-club.js.

const fs = require("fs");
const path = require("path");

const SHELL_PAGE = path.join(__dirname, "..", "public", "rejoindre.html");

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

let shellCache = null;

function between(html, start, end) {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a);
  if (a === -1 || b === -1) throw new Error(`club-shell: "${start}" not found in public/rejoindre.html`);
  return html.slice(a, b);
}

function loadShell() {
  if (shellCache) return shellCache;
  const html = fs.readFileSync(SHELL_PAGE, "utf8").replace(/\r\n/g, "\n");
  const find = (re) => {
    const m = html.match(re);
    if (!m) throw new Error(`club-shell: ${re} not found in public/rejoindre.html`);
    return m;
  };
  const json = (attr) => {
    const m = html.match(new RegExp(`<script[^>]*${attr}[^>]*>([\\s\\S]*?)</script>`));
    return m ? JSON.parse(m[1]) : null;
  };
  shellCache = {
    // From the icon sprite to the end of the full-screen menu. The club pages
    // sit "under" Rejoindre without being it, hence aria-current="true".
    top: between(html, '<svg width="0" height="0"', '<main id="main">').replace(/aria-current="page"/g, 'aria-current="true"'),
    footer: between(html, '<footer class="site-footer">', "</footer>") + "</footer>",
    css: find(/<link rel="stylesheet" href="css\/site\.css[^>]*>/)[0],
    scripts: [
      find(/<script src="js\/smooth-scroll\.js[^>]*><\/script>/)[0],
      find(/<script src="js\/site\.js[^>]*><\/script>/)[0],
    ].join("\n"),
    cityPositions: json("data-tmap-pos") || {},
    regions: json("data-tmap-geo") || [],
  };
  return shellCache;
}

// The shell's links are relative to the site root; club pages live deeper.
function fromRoot(html, root) {
  return html.replace(/\b(href|src)="(?!https?:|mailto:|tel:|data:|#|\/)([^"]*)"/g, `$1="${root}$2"`);
}

const SITE_URL = "https://associationyouthclubs.org/";

// `url` is the page's address from the site root ("clubs/lpm/"). `noindex` keeps
// closed forms out of search results.
function renderPage({ root, url, title, description, body, script = "", noindex = false }) {
  const shell = loadShell();
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  return `<!DOCTYPE html>
<html lang="fr" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${t}</title>
<meta name="description" content="${d}">
${noindex ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${SITE_URL}${url}">
<meta property="og:url" content="${SITE_URL}${url}">`}
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#272863">
<link rel="icon" type="image/png" href="${root}assets/favicon-32.png" sizes="32x32">
<link rel="icon" type="image/png" href="${root}assets/favicon-16.png" sizes="16x16">
<link rel="icon" type="image/png" href="${root}assets/favicon-192.png" sizes="192x192">
<link rel="apple-touch-icon" href="${root}assets/apple-touch-icon.png">
<link rel="shortcut icon" href="${root}assets/favicon.ico">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Association YOUTH CLUBs">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="https://associationyouthclubs.org/assets/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${t}">
<meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="https://associationyouthclubs.org/assets/og-image.jpg">
<script>(function(){var d=document.documentElement;d.classList.add('js');setTimeout(function(){if(!window.__ayc)d.classList.remove('js')},8000);})();</script>
<link rel="preload" href="${root}assets/fonts/site/RedHatDisplay-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${root}assets/fonts/site/Outfit-latin.woff2" as="font" type="font/woff2" crossorigin>
${fromRoot(shell.css, root)}
<link rel="stylesheet" href="${root}css/club.css?v=2">
</head>
<body class="pv-dark-top">
${fromRoot(shell.top, root)}<main id="main">
${body}
</main>
${fromRoot(shell.footer, root)}
${script}
${fromRoot(shell.scripts, root)}
</body>
</html>
`;
}

/* ---------- Map of Tunisia with the club's city ---------- */

// Same normalisation as the map on rejoindre.html: "Béja" -> "beja".
function normalizeCity(city) {
  return String(city || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

function containsPoint(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Returns "" when the city isn't on the map of rejoindre.html.
function renderCityMap(city) {
  const { cityPositions, regions } = loadShell();
  const pos = cityPositions[normalizeCity(city)];
  if (!pos || !regions.length) return "";
  // Positions are percentages of a 600 x 1187.5 drawing.
  const x = pos[0] * 6;
  const y = pos[1] * 11.875;
  const shapes = regions
    .map((region) => {
      const here = region.p.some((poly) => containsPoint(poly.o, x, y));
      const d = region.p.map((poly) => `M${poly.o.map((pt) => pt.map(Math.round).join(" ")).join("L")}Z`).join("");
      return `<path${here ? ' class="is-here"' : ""} d="${d}"/>`;
    })
    .join("");
  // Keep the city in view: the south slides behind the horizon of the header.
  const top = Math.round(Math.max(-20, y - 330));
  return `
    <div class="club-map" role="img" aria-label="Carte de la Tunisie : ${escapeHtml(city)}">
      <svg viewBox="60 ${top} 600 700" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
        <g class="club-map__land">${shapes}</g>
        <circle class="club-map__halo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="20"/>
        <circle class="club-map__dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8"/>
        <text x="${(x + 30).toFixed(1)}" y="${(y + 9).toFixed(1)}">${escapeHtml(city)}</text>
      </svg>
    </div>`;
}

module.exports = { escapeHtml, renderPage, renderCityMap };
