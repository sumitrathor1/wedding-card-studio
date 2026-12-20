# Wedding Card Studio

A production-quality, 100% browser-side wedding invitation personalization studio supporting Hindi (Devanagari) and English names with realistic handwritten fonts, live Fabric.js canvas editing, high-resolution PNG/JPG/PDF export, and bulk generation from CSV/Excel.

## Features

- **Template Management**: Upload PNG, JPG, JPEG, or WEBP wedding cards (up to 25 MB) with drag-and-drop, or start with built-in sample pages. Original templates are never modified.
- **Hindi & English Unicode Text Editor**: Full Devanagari matra and conjunct shaping (`श्री राहुल सिंह`, `श्रीमती पूजा शर्मा`, `Mr. Rahul Singh`) with multi-layer text support.
- **Local Handwritten Font Library**: Self-hosted open-source OFL fonts (`Kalam`, `Playpen Sans Deva`, `Dekko`, `Amita`, `Tiro Devanagari Hindi`, `Gotu`, `Yatra One`, `Noto Sans Devanagari`, `Caveat`, `Dancing Script`, `Great Vibes`, `Patrick Hand`, `Playfair Display`) with license files in `public/fonts/licenses/`.
- **Realistic Pen Ink Effects**: Blue Ballpoint, Dark Blue Ink, Black Ink, Royal Maroon, and Warm Gold/Sepia presets with subtle paper-ink absorption, rotation, and opacity controls.
- **Interactive Canvas Editor**: Drag, resize, rotate, lock, duplicate (`Ctrl+D`), undo (`Ctrl+Z`), redo (`Ctrl+Shift+Z`), delete (`Del`), zoom, fit-to-screen, and Live Preview mode.
- **Bulk Personalization Engine**: Import 100+ names via Manual List, CSV, or Excel (`.xlsx`/`.xls` with column selector), edit/select rows, process sequentially without freezing the browser, and download individual PNG/JPG, ZIP bundles, or a combined multi-page PDF.
- **Local Project Saving**: Autosaves templates, layers, guest lists, and export settings to IndexedDB, with JSON export/import.

## Setup Instructions

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production Build

```bash
npm run build
npm run start
```

## Deploying to Vercel

1. Push the `wedding-card-studio` directory to a GitHub/GitLab/Bitbucket repository.
2. Import the repository in [Vercel](https://vercel.com).
3. Framework Preset: **Next.js** (auto-detected).
4. Build Command: `npm run build`, Output Directory: `.next`.
5. No environment variables or external APIs are required. Click **Deploy**.
