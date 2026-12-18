# Antar Gastrobar website

A static website for **Antar Gastrobar**, Zakyan St 6/36, Yerevan. It has three languages (Russian, English and Armenian), a menu page, WhatsApp booking, a live "open now" status, a map with route links, and structured data for Google.

The research behind it is in [`reports/Antar Gastrobar website research.md`](reports/Antar%20Gastrobar%20website%20research.md).

## How it works

All content lives in data files. Nothing needs to be installed. Node 18 or newer builds the site:

```bash
npm run build        # writes the finished site to dist/
npm run serve        # builds, then serves dist/ at http://localhost:8080
```

| File | What to edit there |
|---|---|
| `src/data/site.json` | Phone, WhatsApp number, address, map coordinates, hours, links, rating, domain |
| `src/data/menu.json` | Menu sections, dishes, descriptions and prices (in AMD) in all three languages |
| `src/i18n/ru.json`, `en.json`, `hy.json` | Every piece of text on the site, one file per language |
| `src/assets/styles.css` | Colours, fonts and layout |
| `src/assets/main.js` | Open/closed status and the booking form |
| `build.mjs` | Page templates, the forest illustration, sitemap and structured data |

Two optional settings for `npm run build`: `PREVIEW=1` marks a draft (adds `noindex` and blocks crawlers in `robots.txt`), and `BASE_PATH=/folder` fixes the 404 page's links when the site lives in a sub-folder.

To show a price, set `"price": 3800` on a menu item. Items without a price show no number, and the menu page tells guests to ask their server.

## Preview on GitHub Pages

`.github/workflows/pages.yml` rebuilds the site and publishes it to **https://dadaryane-cmd.github.io/antar-gastrobar/** every time `main` changes. To turn it on, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions** (this is a one-time step). To publish again without a change, open **Actions → Publish preview to GitHub Pages → Run workflow**.

The preview is a draft. It is built with `PREVIEW=1`, which tells search engines not to index it, so the unconfirmed facts don't end up on Google before the real domain is live.

All links between pages are relative, so the site also works when opened straight from the files: double-click `dist/index.html`.

## Pages

- `/ru/`, `/en/`, `/hy/`: home page (hero, the forest story, bar and kitchen, reviews, groups, booking, how to find us)
- `/ru/menu.html`, `/en/menu.html`, `/hy/menu.html`: menu
- `/`: sends visitors to their browser's language (Armenian → `/hy/`; Russian, Ukrainian, Belarusian or Kazakh → `/ru/`; everything else → `/en/`)
- `/404.html`: "Lost in the forest?" in all three languages
- `sitemap.xml` and `robots.txt`

## Booking

The form does not need a server. When a guest presses **Send on WhatsApp**, it opens WhatsApp with a ready-made message to the number in `site.json` → `whatsapp`, written in the guest's language. Staff confirm by replying. Guests can call instead.

## Before launch: confirm with the owner

The site uses the best public information available in December 2026. These items are unconfirmed and are marked `CONFIRM` in `src/data/site.json`:

1. **Address.** The site uses *Zakyan 6/36*. Instagram captions also say *36/6*, and Yandex says *Khorenatsi St 14*. Pick one and use it everywhere: on the site, Google, Yandex and 2GIS.
2. **WhatsApp number.** The site assumes it's the same as the phone, +374 44 877 377.
3. **Hours and breakfast.** The site says every day 12:00–00:00 and lists breakfast, as Instagram does. Check whether breakfast starts earlier.
4. **Full menu and prices.** `menu.json` lists only dishes the bar has shown in public posts, with no prices.
5. **Logo source file.** The logo (three trees, ANTAR, GASTROBAR) is traced from the owner's 1080 px PNG in `src/brand/` by `scripts/trace-logo.py`, which writes the SVGs, the iPhone icon and the 512 px PNG into `src/assets/brand/`. If the designer has the original vector file (AI, EPS, PDF or SVG) and the exact gold, use those instead. Run `python3 scripts/trace-logo.py` (needs Pillow and potrace) after replacing the PNG.
6. **Photos.** Two interior photos are in (bar counter, back bar; originals in `src/photos/`, web sizes in `src/assets/photos/`). Still needed: the entrance from Zakyan Street, the room with tables, two signature drinks and two dishes. Ask whether the interior shots are edited or retouched, so the room matches what guests will see.
7. **Reviews.** The two quotes are public Yandex Maps reviews. Get the bar's OK before featuring them, and update the 4.7 / 12 ratings figure as it changes.
8. **Domain.** `siteUrl` is a placeholder (`https://antargastrobar.am`). Register the real domain and set it, because canonical links, the sitemap and structured data use it.
9. **Legal name.** The footer shows "Antar bar LLC" / ООО «Антар бар» / «Անտառ բար» ՍՊԸ. Check the Armenian form.
10. **Payment methods.** The footer and structured data list them only once `paymentAccepted` in `site.json` is filled in (for example cash, ArCa, Visa, Mastercard, Idram).
11. **Armenian text.** Have a native speaker proofread `src/i18n/hy.json` and the Armenian lines in `menu.json`.

## Launch checklist

- Upload the contents of `dist/` to any static host: Hostinger, Netlify, Cloudflare Pages, GitHub Pages or an Armenian host. Point the host's 404 page at `404.html`.
- Create a **Google Business Profile**; the bar has none. Then make the name, address, phone and hours identical on Google, Yandex Maps and 2GIS.
- Put the website link in the Instagram bio.
- Submit `sitemap.xml` in Google Search Console and Yandex Webmaster.
