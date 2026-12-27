# Fluid Editorial Day-to-Night Portfolio Shell

A zero-dependency, sleek editorial portfolio shell powered by your **full-resolution `1920×1080` Day → Golden Hour → Starry Night** film.

## Files
- `data.js` — Edit this single file to replace placeholders with your real name, manifesto, stats, projects, timeline, email, and social links.
- `index.html` — Borderless editorial layout, interactive bottom film scrubber, slide-over case-study drawer, and minimal inquiry drawer.
- `styles.css` — Open atmospheric typography directly over the sharp 1080p canvas (no boxed cards, no blur across the center tree), kinetic hairline ledger, and native `<dialog>` curtains.
- `main.js` — Native `1920×1080` WebP frame engine with high-quality DPR smoothing, clickable/draggable timeline scrubber, cursor-following preview window, magnetic links, and reduced-motion fallbacks.
- `assets/frames/` — 100 full **`1920×1080` WebP frames (`q=86`, `7.6 MB` total)** — crisp foliage, clouds, and stars.
- `assets/poster-day.webp`, `poster-dusk.webp`, `poster-night.webp` — Crisp `1920×1080` stills.
- `assets/hero-1080.mp4` — Bit-for-bit untouched video stream (audio stripped, `faststart`, `5.3 MB`).

## Local Preview
```bash
python3 -m http.server 4173
# Open http://localhost:4173
```

## Free Deployment
- **GitHub Pages:** Push `portfolio/` to a repo and enable **Settings → Pages**.
- **Netlify Drop:** Drag the `portfolio/` folder onto https://app.netlify.com/drop.
- **Vercel:** Import as a static project (no build command needed).
