# Fluid Editorial Day-to-Night Portfolio Shell

A zero-dependency, sleek editorial portfolio shell powered by a **single hardware-accelerated `1920×1080` `24 fps` zero-B-frame video (`hero-scrub.mp4`, `SSIM 0.9938`)**.

## Files
- `data.js` — Edit this single file to replace placeholders with your real name, manifesto, stats, projects, timeline, email, and social links.
- `index.html` — Borderless editorial layout, native `<video>` cinema stage, interactive bottom film scrubber, slide-over case-study drawer, and minimal inquiry drawer.
- `styles.css` — Adaptive daylight/golden-hour/night styling, aspect-aware portrait `16:9` feathered video framing (prevents 2× zoom blur on phones and mobile "Desktop site" mode), kinetic hairline ledger, and native `<dialog>` curtains.
- `main.js` — Non-blocking `24 fps` video scrubbing engine (`seeking` queue + decoder warm-up), live ambient sky/cloud color interpolation, cursor-following preview card, magnetic links, and reduced-motion fallbacks.
- `assets/hero-scrub.mp4` — Crisp `1920×1080` `24 fps` H.264 High Profile (`GOP=6`, `-bf 0`, `7.6 MB`, no audio, `faststart`).
- `assets/poster-day.webp`, `poster-dusk.webp`, `poster-night.webp` — Crisp `1920×1080` stills (`q=92`).

## Local Preview
```bash
python3 -m http.server 4173
# Open http://localhost:4173
```

## Live Preview (GitHub Pages)
https://reddy076.github.io/portfolio-preview/
