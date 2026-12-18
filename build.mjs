// Static site generator for Antar Gastrobar. No dependencies: `node build.mjs`.
// Reads src/data/*.json and src/i18n/*.json, writes the finished site to dist/.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const site = read("src/data/site.json");
const menu = read("src/data/menu.json");
const LANGS = ["ru", "en", "hy"]; // Russian first: it is the bar's current audience.
// Line-break hygiene: glue short words to the next word (and Armenian auxiliaries to the previous one)
// so no line ends on "в", "с", "a", "the" or starts with a lone "է".
const NB = "\u00a0";
const SHORT = {
  ru: /(^|[\s(«])(в|во|с|со|к|ко|у|о|об|и|а|но|на|не|ни|за|по|до|от|из|для|без|при|про|над|под|что|как|это|вы|мы|я)\s+/giu,
  en: /(^|[\s(“])(a|an|the|to|of|in|at|on|by|for|and|or|no|is|we|our|your|it|as|&)\s+/giu,
  hy: /(^|[\s(«])(և|ու|որ|ի|այն|մեր|ձեր|այս|չի|ոչ)\s+/giu,
};
function typo(lang, str) {
  if (typeof str !== "string") return str;
  let out = str.replace(SHORT[lang], (m, pre, w) => `${pre}${w}${NB}`).replace(SHORT[lang], (m, pre, w) => `${pre}${w}${NB}`);
  out = out.replace(/ (—|–)/g, `${NB}$1`); // dash never starts a line
  if (lang === "hy") out = out.replace(/ (է|են|ենք|եմ|ես|էր|էին)(?=[\s։,.!?]|$)/gu, `${NB}$1`);
  return out;
}
const deepTypo = (lang, v) =>
  typeof v === "string" ? typo(lang, v)
  : Array.isArray(v) ? v.map((x) => deepTypo(lang, x))
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepTypo(lang, x)]))
  : v;
const t = Object.fromEntries(LANGS.map((l) => {
  const raw = read(`src/i18n/${l}.json`);
  // The WhatsApp message keeps plain spaces: it is text the guest sends, not page layout.
  const { message, messageComment } = raw.book;
  const out = deepTypo(l, raw);
  Object.assign(out.book, { message, messageComment });
  return [l, out];
}));
for (const sec of menu.sections) for (const it of sec.items) for (const l of LANGS) {
  if (it.name?.[l]) it.name[l] = typo(l, it.name[l]);
  if (it.desc?.[l]) it.desc[l] = typo(l, it.desc[l]);
}
const out = join(root, "dist");
const base = site.siteUrl.replace(/\/$/, "");

// ---------- helpers ----------
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
const hours = { open: site.hours.open, close: site.hours.close };
const pagePath = (lang, page) => `/${lang}/${page === "home" ? "" : page + ".html"}`;
// Links between pages are relative, so the site works from any folder (GitHub Pages, a USB stick, a double-click).
// Language pages live one folder down, so they reach each other through "../".
const link = (lang, page) => `../${lang}/${page === "home" ? "index.html" : page + ".html"}`;
// The 404 page can be served at any depth, so it uses absolute links under BASE_PATH (e.g. "/antar-gastrobar").
const BASE_PATH = (process.env.BASE_PATH || "").replace(/\/$/, "");
// PREVIEW=1 marks a draft deployment: search engines are asked not to index it.
const PREVIEW = process.env.PREVIEW === "1";
const robotsMeta = PREVIEW ? '\n<meta name="robots" content="noindex, nofollow">' : "";
const fmtPrice = (n, cur) => `${n.toLocaleString("ru-RU").replace(/\u00a0/g, "\u202f")}\u00a0${cur}`;

// Small deterministic random so the forest looks the same on every build.
function rng(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

// One pine: stacked tiers drawn as a single polygon, trunk included.
function pine(x, baseY, h, w) {
  const top = baseY - h;
  const tiers = 4;
  const right = [];
  for (let i = 1; i <= tiers; i++) {
    const y = top + h * 0.84 * (i / tiers);
    const hw = (w / 2) * (i / tiers) ** 0.9;
    right.push([x + hw, y]);
    if (i < tiers) right.push([x + hw * 0.42, y - h * 0.02]);
  }
  const lastY = right[right.length - 1][1];
  const tw = Math.max(2, w * 0.06);
  const pts = [[x, top], ...right, [x + tw, lastY], [x + tw, baseY], [x - tw, baseY], [x - tw, lastY]];
  const left = right.map(([px, py]) => [2 * x - px, py]).reverse();
  return [...pts, ...left].map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
}

function forestSvg() {
  const W = 2400, H = 420;
  const rand = rng(36);
  const layer = (count, minH, maxH, cls) => {
    let polys = "";
    for (let i = 0; i < count; i++) {
      const x = (i + rand() * 0.8) * (W / count);
      const h = minH + rand() * (maxH - minH);
      polys += `<polygon points="${pine(x, H, h, h * (0.34 + rand() * 0.1))}"/>`;
    }
    return `<g class="${cls}">${polys}</g>`;
  };
  return `<svg class="hero__forest" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">
${layer(39, 150, 300, "forest__back")}
${layer(26, 210, 410, "forest__front")}
</svg>`;
}

// The owner's logo, traced to vector by scripts/trace-logo.py into src/assets/brand/.
// `pre` is the path from the page to /assets/ ("../assets/" on language pages).
const logo = (pre, file, cls, alt = "") => {
  const box = { logo: [882, 680], mark: [446, 352], name: [882, 186] }[file.split("-")[0]];
  return `<img class="${cls}" src="${pre}brand/${file}.svg" alt="${esc(alt)}" width="${box[0]}" height="${box[1]}">`;
};

const icon = {
  phone: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>`,
  whatsapp: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2z"/></svg>`,
  threads: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.7 11.1c-.1 0-.2-.1-.3-.1-.2-3-1.8-4.7-4.6-4.7-1.7 0-3.1.7-3.9 2l1.5 1c.6-.9 1.6-1.1 2.4-1.1 1 0 1.7.3 2.2.9.3.4.6 1 .7 1.7a12.7 12.7 0 0 0-2.8-.1c-2.8.2-4.6 1.8-4.5 4.1.1 1.1.6 2.1 1.5 2.7.8.5 1.8.8 2.9.7 1.4-.1 2.5-.6 3.3-1.6.6-.8 1-1.8 1.1-3 .7.4 1.2 1 1.5 1.7.5 1.2.5 3.1-1 4.6-1.3 1.3-2.9 1.9-5.3 1.9-2.7 0-4.7-.9-6-2.6-1.3-1.6-1.9-3.9-2-6.8.1-2.9.7-5.2 2-6.8 1.3-1.7 3.3-2.5 6-2.6 2.7 0 4.8.9 6.1 2.6.7.8 1.2 1.9 1.5 3.1l1.8-.5a10 10 0 0 0-1.8-3.8C17.2 1.9 14.6.8 11.3.8 8 .8 5.5 1.9 3.8 4 2.3 5.9 1.5 8.6 1.5 12s.8 6.1 2.3 8c1.7 2.1 4.2 3.2 7.5 3.2 2.9 0 5-.8 6.7-2.5 2.3-2.3 2.2-5.1 1.4-6.9a5 5 0 0 0-2.7-2.7zm-4.8 4.6c-1.2.1-2.4-.5-2.5-1.5 0-.8.6-1.7 2.5-1.8h.7c.7 0 1.4.1 2 .2-.2 2.4-1.4 3-2.7 3.1z"/></svg>`,
  insta: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm6-7.9a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM21.9 8c-.1-1.6-.4-3-1.6-4.2S17.6 2.1 16 2c-1.6-.1-6.4-.1-8 0-1.6.1-3 .4-4.2 1.6S2.1 6.4 2 8c-.1 1.6-.1 6.4 0 8 .1 1.6.4 3 1.6 4.2S6.4 21.9 8 22c1.6.1 6.4.1 8 0 1.6-.1 3-.4 4.2-1.6s1.5-2.6 1.6-4.2c.1-1.6.1-6.4 0-8zm-2.1 9.8a3.3 3.3 0 0 1-1.9 1.9c-1.3.5-4.3.4-5.9.4s-4.6.1-5.9-.4a3.3 3.3 0 0 1-1.9-1.9c-.5-1.3-.4-4.3-.4-5.8s-.1-4.6.4-5.9a3.3 3.3 0 0 1 1.9-1.9c1.3-.5 4.3-.4 5.9-.4s4.6-.1 5.9.4a3.3 3.3 0 0 1 1.9 1.9c.5 1.3.4 4.3.4 5.9s.1 4.5-.4 5.8z"/></svg>`,
};

// Interior photos from the owner, in two widths each (src/assets/photos/).
const photo = (name, widths, ratio, alt, cls, sizes) => {
  const [small, large] = widths;
  return `<img class="${cls}" src="../assets/photos/${name}-${small}.webp" srcset="../assets/photos/${name}-${small}.webp ${small}w, ../assets/photos/${name}-${large}.webp ${large}w" sizes="${sizes}" width="${large}" height="${Math.round(large * ratio)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
};

// ---------- shared page chrome ----------
const FONTS =
  "https://fonts.googleapis.com/css2?family=Fira+Sans+Extra+Condensed:wght@500;700;800&family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&family=Noto+Sans+Armenian:wdth,wght@62.5..100,500..800&family=Noto+Serif+Armenian:wght@400;600&display=swap";

function head(lang, page, title, description) {
  const alternates = LANGS.map(
    (l) => `<link rel="alternate" hreflang="${l}" href="${base}${pagePath(l, page)}">`
  ).join("\n");
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">${robotsMeta}
<link rel="canonical" href="${base}${pagePath(lang, page)}">
${alternates}
<link rel="alternate" hreflang="x-default" href="${base}${pagePath("en", page)}">
<meta name="theme-color" content="#06261A">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${base}${pagePath(lang, page)}">
<meta property="og:image" content="${base}/assets/og.png">
<meta property="og:locale" content="${{ ru: "ru_RU", en: "en_US", hy: "hy_AM" }[lang]}">
<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../assets/brand/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="../assets/styles.css">
<script src="../assets/main.js" defer></script>
</head>`;
}

function header(lang, page) {
  const s = t[lang];
  const switcher = LANGS.map((l) =>
    l === lang
      ? `<li><span aria-current="true" lang="${l}">${t[l].langShort}</span></li>`
      : `<li><a href="${link(l, page)}" hreflang="${l}" lang="${l}" title="${esc(t[l].langName)}">${t[l].langShort}</a></li>`
  ).join("");
  const home = link(lang, "home");
  const anchor = (id) => (page === "home" ? `#${id}` : `${home}#${id}`);
  return `<a class="skip" href="#main">${esc(s.nav.skip)}</a>
<header class="site-header">
  <a class="brand" href="${home}" aria-label="${esc(site.name)}, ${esc(s.nav.home)}">${logo("../assets/", "mark-gold", "brand__mark")}${logo("../assets/", "name-gold", "brand__name")}</a>
  <nav class="site-nav" aria-label="Main">
    <a href="${link(lang, "menu")}"${page === "menu" ? ' aria-current="page"' : ""}>${esc(s.nav.menu)}</a>
    <a href="${anchor("book")}">${esc(s.nav.book)}</a>
    <a href="${anchor("visit")}">${esc(s.nav.visit)}</a>
  </nav>
  <ul class="lang-switch" aria-label="${esc(s.nav.language)}">${switcher}</ul>
  <a class="header-call" href="tel:${site.phone}">${icon.phone}<span>${esc(site.phoneDisplay)}</span></a>
</header>`;
}

function footer(lang, page = "home") {
  const s = t[lang];
  const f = s.footer;
  const yandexName = lang === "ru" ? "Яндекс Картах" : site.rating.source;
  const addressLines = [lang, ...LANGS.filter((l) => l !== lang && l !== "en")].map((l, i) =>
    `<span lang="${l}"${i ? ' class="footer__alt"' : ""}>${esc(site.address.street[l])}, ${esc(site.address.city[l])}</span>`).join("");
  const payments = site.paymentAccepted?.length
    ? `<li>${esc(fill(f.payments, { list: site.paymentAccepted.join(", ") }))}</li>` : "";
  return `<footer class="site-footer">
  <div class="footer__col footer__brand">
    ${logo("../assets/", "logo-gold", "footer__logo", "Antar Gastrobar")}
    <p>${esc(f.tagline)}</p>
    <p class="footer__rating"><a href="${site.links.yandex}reviews/" rel="noopener"><strong>${site.rating.value}</strong> ${esc(fill(f.rating, { value: "", source: yandexName, count: site.rating.count }).replace(/^\s+/, ""))}</a></p>
  </div>
  <div class="footer__col">
    <h2>${esc(f.visitTitle)}</h2>
    <address>${addressLines}</address>
    <p>${esc(fill(s.status.daily, hours))}</p>
    <p class="footer__maps">${esc(f.maps)}: <a href="${site.links.google}" rel="noopener">Google Maps</a>, <a href="${site.links.yandex}" rel="noopener">${lang === "ru" ? "Яндекс Карты" : "Yandex Maps"}</a>, <a href="${site.links.twogis}" rel="noopener">2GIS</a></p>
  </div>
  <div class="footer__col">
    <h2>${esc(f.contactTitle)}</h2>
    <ul class="footer__contact">
      <li><a href="tel:${site.phone}">${icon.phone}<span>${esc(site.phoneDisplay)}</span></a></li>
      <li><a href="https://wa.me/${site.whatsapp}" rel="noopener">${icon.whatsapp}<span>${esc(f.whatsapp)}</span></a></li>
      <li><a href="${site.links.instagram}" rel="noopener">${icon.insta}<span>@antar_gastrobar_yvn</span></a></li>
      <li><a href="${site.links.threads}" rel="noopener">${icon.threads}<span>Threads</span></a></li>
    </ul>
  </div>
  <div class="footer__col">
    <h2>${esc(f.trustTitle)}</h2>
    <ul class="footer__notes">
      <li>${esc(f.booking)}</li>
      <li>${esc(f.privacy)}</li>
      <li>${esc(f.coffee)}</li>
      <li>${esc(f.englishMenu)}</li>
      ${payments}
      <li class="footer__adult"><span class="footer__badge" aria-hidden="true">18+</span>${esc(f.drink)}</li>
    </ul>
  </div>
  <p class="footer__legal">© ${new Date().getFullYear()} ${esc(fill(f.company, { legal: f.legal }))}. ${esc(f.rights)}</p>
</footer>
<nav class="action-bar${page === "menu" ? " action-bar--two" : ""}" aria-label="${esc(s.nav.book)}">
  <a class="btn btn--ghost btn--icon" href="tel:${site.phone}" aria-label="${esc(s.nav.call)} ${esc(site.phoneDisplay)}">${icon.phone}</a>
  ${page === "menu" ? "" : `<a class="btn btn--ghost" href="${link(lang, "menu")}">${esc(s.nav.menu)}</a>`}
  <a class="btn" href="${link(lang, "home")}#book">${esc(s.nav.book)}</a>
</nav>`;
}

const statusLine = (lang) =>
  `<p class="status" data-status data-open="${hours.open}" data-close="${hours.close}" data-text-open="${esc(t[lang].status.open)}" data-text-closed="${esc(t[lang].status.closed)}"><span class="status__dot" aria-hidden="true"></span><span class="status__text">${esc(fill(t[lang].status.daily, hours))}</span></p>`;

function jsonLd(lang) {
  const data = {
    "@context": "https://schema.org",
    "@type": ["BarOrPub", "Restaurant"],
    "@id": `${base}/#bar`,
    name: site.name,
    legalName: site.legalName,
    url: `${base}${pagePath(lang, "home")}`,
    telephone: site.phone,
    image: `${base}/assets/og.png`,
    logo: `${base}/assets/brand/logo-512.png`,
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street[lang],
      addressLocality: site.address.city[lang],
      postalCode: site.address.postalCode,
      addressCountry: "AM",
    },
    geo: { "@type": "GeoCoordinates", latitude: site.geo.lat, longitude: site.geo.lng },
    openingHoursSpecification: [{
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: site.hours.open,
      closes: site.hours.close === "00:00" ? "23:59" : site.hours.close,
    }],
    servesCuisine: ["European", "Cocktails"],
    acceptsReservations: true,
    hasMenu: `${base}${pagePath(lang, "menu")}`,
    currenciesAccepted: "AMD",
    ...(site.paymentAccepted?.length ? { paymentAccepted: site.paymentAccepted.join(", ") } : {}),
    sameAs: [site.links.instagram, site.links.threads, site.links.yandex, site.links.twogis],
  };
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

// ---------- pages ----------
function homePage(lang) {
  const s = t[lang];
  const timeOptions = [];
  const [oh] = hours.open.split(":").map(Number);
  const ch = hours.close === "00:00" ? 24 : Number(hours.close.split(":")[0]);
  for (let h = oh; h < ch; h++) for (const m of ["00", "30"]) {
    if (h === ch - 1 && m === "30") continue; // last booking an hour before close
    const v = `${String(h).padStart(2, "0")}:${m}`;
    timeOptions.push(`<option value="${v}"${v === "19:00" ? " selected" : ""}>${v}</option>`);
  }
  const guestOptions = Array.from({ length: 12 }, (_, i) => `<option${i === 1 ? " selected" : ""}>${i + 1}</option>`).join("") + `<option value="12+">12+</option>`;
  const quotes = s.reviews.quotes.map((q) => `<figure class="quote">
      <blockquote><p>${esc(q.text)}</p></blockquote>
      <figcaption>${esc(q.author)}, ${esc(q.source)}${s.reviews.translated ? `<span class="quote__note">${esc(s.reviews.translated)}</span>` : ""}</figcaption>
    </figure>`).join("\n    ");
  const otherScripts = LANGS.filter((l) => l !== lang && l !== "en").map((l) =>
    `<span lang="${l}">${esc(site.address.street[l])}, ${esc(site.address.city[l])}</span>`).join("");
  const osm = (() => {
    const { lat, lng } = site.geo;
    const bbox = [lng - 0.006, lat - 0.0032, lng + 0.006, lat + 0.0032].map((n) => n.toFixed(5)).join("%2C");
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`;
  })();

  const booking = {
    message: s.book.message, messageComment: s.book.messageComment,
    sent: s.book.sent, errorRequired: s.book.errorRequired, whatsapp: site.whatsapp,
  };

  return `${head(lang, "home", s.meta.title, s.meta.description)}
<body class="page page--home">
${header(lang, "home")}
<main id="main">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero__stage">
      <h1 id="hero-title" class="hero__mark">${logo("../assets/", "logo-gold", "hero__logo", "Antar Gastrobar")}</h1>
      ${forestSvg()}
    </div>
    <div class="hero__floor">
      <div class="hero__copy">
        <p class="hero__slogan">${esc(s.hero.slogan)}</p>
        <div class="hero__now">${statusLine(lang)}<p><a href="#visit">${esc(site.address.street[lang])}</a></p></div>
        <p class="hero__lede">${esc(s.hero.lede)}</p>
        <div class="hero__actions">
          <a class="btn" href="#book">${esc(s.hero.book)}</a>
          <a class="btn btn--ghost" href="${link(lang, "menu")}">${esc(s.hero.menu)}</a>
        </div>
      </div>
      <div class="hero__facts">
        ${statusLine(lang)}
        <p><a href="#visit">${esc(site.address.street[lang])}, ${esc(site.address.city[lang])}</a></p>
        <p><a href="tel:${site.phone}">${esc(site.phoneDisplay)}</a></p>
      </div>
    </div>
  </section>

  <section class="forest on-light" aria-labelledby="forest-title">
    <h2 id="forest-title" class="section-title">${esc(s.forest.title)}</h2>
    <p class="forest__pun" lang="hy">${esc(s.forest.pun)}</p>
    ${s.forest.translation ? `<p class="forest__translation">${esc(s.forest.translation)}</p>` : ""}
    <figure class="forest__photo">${photo("bar-counter", [640, 1078], 1410 / 1078, s.photos.counter, "photo", "(min-width: 1000px) 40vw, 100vw")}</figure>
    <p class="forest__body">${esc(s.forest.body)}</p>
  </section>

  <section class="offer" aria-labelledby="offer-title">
    <h2 id="offer-title" class="section-title">${esc(s.offer.title)}</h2>
    <figure class="offer__photo">${photo("back-bar", [700, 1308], 1126 / 1308, s.photos.backBar, "photo", "100vw")}</figure>
    <div class="offer__grid">
      ${["bar", "kitchen", "day"].map((k) => `<div class="offer__item"><h3>${esc(s.offer[k].title)}</h3><p>${esc(s.offer[k].body)}</p></div>`).join("\n      ")}
    </div>
    <p><a class="text-link" href="${link(lang, "menu")}">${esc(s.offer.cta)}</a></p>
  </section>

  <section class="reviews" aria-labelledby="reviews-title">
    <h2 id="reviews-title" class="section-title">${esc(s.reviews.title)}</h2>
    <p class="reviews__rating"><span class="reviews__score">${site.rating.value}</span> <a href="${site.links.yandex}reviews/" rel="noopener">${esc(fill(s.reviews.rating, { value: "★", source: lang === "ru" ? "Яндекс Картах" : site.rating.source, count: site.rating.count }))}</a></p>
    ${quotes}
  </section>

  <section class="book" id="book" aria-labelledby="book-title">
    <div class="book__intro">
      <h2 id="book-title" class="section-title">${esc(s.book.title)}</h2>
      <p>${esc(s.book.intro)}</p>
      <p class="book__groups">${esc(s.book.groups)}</p>
      <p class="book__call">${esc(s.book.or)} <a href="tel:${site.phone}">${esc(fill(s.book.callUs, { phone: site.phoneDisplay }))}</a></p>
    </div>
    <form class="book__form" id="book-form" novalidate>
      <div class="field"><label for="b-name">${esc(s.book.name)}</label><input id="b-name" name="name" autocomplete="name" required></div>
      <div class="field"><label for="b-phone">${esc(s.book.phone)}</label><input id="b-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+374" required></div>
      <div class="field"><label for="b-date">${esc(s.book.date)}</label><input id="b-date" name="date" type="date" required></div>
      <div class="field field--pair">
        <div><label for="b-time">${esc(s.book.time)}</label><select id="b-time" name="time" required>${timeOptions.join("")}</select></div>
        <div><label for="b-guests">${esc(s.book.guests)}</label><select id="b-guests" name="guests">${guestOptions}</select></div>
      </div>
      <div class="field field--wide"><label for="b-comment">${esc(s.book.comment)}</label><textarea id="b-comment" name="comment" rows="2" aria-describedby="b-comment-hint"></textarea><p class="hint" id="b-comment-hint">${esc(s.book.commentHint)}</p></div>
      <div class="field field--wide"><button class="btn" type="submit">${esc(s.book.submit)}</button><p class="form-status" role="status" aria-live="polite"></p></div>
      <script type="application/json" id="booking-i18n">${JSON.stringify(booking).replace(/</g, "\\u003c")}</script>
    </form>
  </section>

  <section class="visit on-light" id="visit" aria-labelledby="visit-title">
    <div class="visit__info">
      <h2 id="visit-title" class="section-title">${esc(s.visit.title)}</h2>
      <dl>
        <div><dt>${esc(s.visit.address)}</dt><dd><strong>${esc(site.address.street[lang])}, ${esc(site.address.city[lang])}</strong>${otherScripts}<span class="visit__landmark">${esc(s.visit.landmark)}</span></dd></div>
        <div><dt>${esc(s.visit.hours)}</dt><dd>${esc(fill(s.status.daily, hours))}</dd></div>
        <div><dt>${esc(s.visit.contact)}</dt><dd><a href="tel:${site.phone}">${esc(site.phoneDisplay)}</a></dd></div>
      </dl>
      <p class="visit__routes-label">${esc(s.visit.routes)}</p>
      <p class="visit__routes">
        <a class="btn btn--ghost btn--small" href="${site.links.google}" rel="noopener">Google Maps</a>
        <a class="btn btn--ghost btn--small" href="${site.links.yandex}" rel="noopener">${lang === "ru" ? "Яндекс Карты" : "Yandex Maps"}</a>
        <a class="btn btn--ghost btn--small" href="${site.links.twogis}" rel="noopener">2GIS</a>
      </p>
    </div>
    <div class="visit__map"><iframe title="${esc(s.visit.mapTitle)}" src="${osm}" loading="lazy" referrerpolicy="no-referrer"></iframe></div>
  </section>
</main>
${footer(lang, "home")}
${jsonLd(lang)}
</body>
</html>
`;
}

function menuPage(lang) {
  const s = t[lang];
  const sections = menu.sections.map((sec) => `<section class="menu-section" id="${sec.id}" aria-labelledby="m-${sec.id}">
    <h2 id="m-${sec.id}">${esc(sec.title[lang])}</h2>
    <ul class="menu-list">
      ${sec.items.map((it) => `<li class="menu-item${it.signature ? " menu-item--signature" : ""}">
        <div class="menu-item__head"><h3>${esc(it.name[lang])}</h3>${it.signature ? `<span class="tag">${logo("../assets/", "mark-forest", "tag__icon")}${esc(s.menuPage.signature)}</span>` : ""}${typeof it.price === "number" ? `<span class="menu-item__price">${fmtPrice(it.price, s.menuPage.currency)}</span>` : ""}</div>
        ${it.desc?.[lang] ? `<p>${esc(it.desc[lang])}</p>` : ""}
      </li>`).join("\n      ")}
    </ul>
  </section>`).join("\n  ");
  const anyPriceMissing = menu.sections.some((sec) => sec.items.some((it) => typeof it.price !== "number"));
  return `${head(lang, "menu", s.meta.menuTitle, s.meta.menuDescription)}
<body class="page page--menu">
${header(lang, "menu")}
<main id="main" class="menu">
  <div class="menu__intro">
    <h1 class="section-title">${esc(s.menuPage.title)}</h1>
    <p>${esc(s.menuPage.intro)}</p>
    ${anyPriceMissing ? `<p class="menu__note">${esc(s.menuPage.pricesSoon)}</p>` : ""}
  </div>
  <nav class="menu__tabs" aria-label="${esc(s.menuPage.title)}">
    ${menu.sections.map((sec) => `<a href="#${sec.id}">${esc(sec.title[lang])}</a>`).join("")}
  </nav>
  ${sections}
  <div class="menu__outro">
    <p>${esc(s.menuPage.allergy)}</p>
    <a class="btn" href="${link(lang, "home")}#book">${esc(s.menuPage.bookCta)}</a>
  </div>
</main>
${footer(lang, "menu")}
</body>
</html>
`;
}

function notFoundPage() {
  const blocks = LANGS.map((l) => `<div class="nf__block" lang="${l}"><h2>${esc(t[l].notFound.title)}</h2><p>${esc(t[l].notFound.body)}</p><p><a class="text-link" href="${BASE_PATH}/${l}/">${esc(t[l].notFound.cta)}</a></p></div>`).join("\n  ");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.en.meta.notFoundTitle)}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="${BASE_PATH}/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="${BASE_PATH}/assets/styles.css">
</head>
<body class="page page--nf">
<main id="main" class="nf">
  ${logo(`${BASE_PATH}/assets/`, "logo-gold", "nf__logo", "Antar Gastrobar")}
  ${blocks}
</main>
</body>
</html>
`;
}

function rootPage() {
  // Sends visitors to their language; search engines get hreflang links and a plain list.
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(site.name)}</title>
<meta name="description" content="${esc(t.en.meta.description)}">${robotsMeta}
<link rel="canonical" href="${base}/">
${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${base}/${l}/">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${base}/en/">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/styles.css">
<script>
(function () {
  var langs = (navigator.languages || [navigator.language || "en"]).map(function (l) { return l.toLowerCase(); });
  var pick = "en";
  for (var i = 0; i < langs.length; i++) {
    if (langs[i].indexOf("hy") === 0) { pick = "hy"; break; }
    if (/^(ru|uk|be|kk)/.test(langs[i])) { pick = "ru"; break; }
    if (langs[i].indexOf("en") === 0) { pick = "en"; break; }
  }
  location.replace(pick + (location.protocol === "file:" ? "/index.html" : "/"));
})();
</script>
</head>
<body class="page page--nf">
<main class="nf">
  <h1>${logo("assets/", "logo-gold", "nf__logo", "Antar Gastrobar")}</h1>
  <p>${LANGS.map((l) => `<a class="text-link" href="${l}/index.html" hreflang="${l}" lang="${l}">${t[l].langName}</a>`).join(" ")}</p>
</main>
</body>
</html>
`;
}

function sitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = ["home", "menu"].flatMap((page) => LANGS.map((l) => `  <url>
    <loc>${base}${pagePath(l, page)}</loc>
    <lastmod>${today}</lastmod>
${LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${base}${pagePath(a, page)}"/>`).join("\n")}
    <xhtml:link rel="alternate" hreflang="x-default" href="${base}${pagePath("en", page)}"/>
  </url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

// ---------- write ----------
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "assets"), { recursive: true });
cpSync(join(root, "src/assets"), join(out, "assets"), { recursive: true });
// Favicon: the three trees, gold on the logo's green, on a rounded square.
{
  const mark = readFileSync(join(root, "src/assets/brand/mark-gold.svg"), "utf8");
  const paths = mark.slice(mark.indexOf("<path"), mark.lastIndexOf("</svg>"));
  writeFileSync(join(out, "assets/favicon.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#092517"/>` +
    `<svg x="6" y="9" width="52" height="46" viewBox="318 160 446 352" fill="#E8CC6B">${paths}</svg></svg>\n`);
}
for (const l of LANGS) {
  mkdirSync(join(out, l), { recursive: true });
  writeFileSync(join(out, l, "index.html"), homePage(l));
  writeFileSync(join(out, l, "menu.html"), menuPage(l));
}
writeFileSync(join(out, "index.html"), rootPage());
writeFileSync(join(out, "404.html"), notFoundPage());
writeFileSync(join(out, "sitemap.xml"), sitemap());
writeFileSync(join(out, "robots.txt"), PREVIEW
  ? "User-agent: *\nDisallow: /\n"
  : `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);
console.log(`Built ${LANGS.length * 2 + 2} pages into dist/${PREVIEW ? " (preview: not indexed)" : ""}${BASE_PATH ? `, 404 links under ${BASE_PATH}/` : ""}`);
