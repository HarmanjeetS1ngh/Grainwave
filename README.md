# Grainwave

Generate grainy gradient backgrounds in the browser, with colour-theory palettes and exports up to 8K.

![Grainwave desktop interface](screenshot.png)

## Features

- Five colour mixes: analogous, complementary, split, triadic and mono
- Randomise everything, or change only the colours or only the pattern
- Controls for grain, grain size, warp and softness
- Aspect ratios 1:1, 16:9, 9:16, 4:3 and 3:4, plus custom dimensions
- Export as WEBP, JPG or PNG, from 720p to 8K
- Fast 720p live preview; full-size rendering happens in a Web Worker on download
- Copy the palette's hex codes, or share a link that recreates your settings
- Mobile layout with the preview pinned while you scroll

## Tech stack

TypeScript, WebGL2, Web Workers, Vite and Tabler Icons. No UI framework.

## Run locally

Requires [Node.js](https://nodejs.org) 18 or later.

```bash
npm install
npm run dev
```

To open it on a phone on the same Wi-Fi network:

```bash
npx vite --host
```

## Build and deploy

```bash
npm run build
```

The site is generated in `dist/`. For Cloudflare Pages, use `npm run build` as the build command and `dist` as the output directory.

## Browser support

Needs WebGL2 with float render targets, plus `OffscreenCanvas` for downloads. Very large exports (6K, 8K) may fail on phones or older GPUs.

## Keyboard

Press `Space` to randomise.

## AI mode (Gemini)

Create a file named `.dev.vars` in the project folder containing `GEMINI_API_KEY=your-key`, then:

```bash
npm run build
npx wrangler@4 dev
```

`npm run dev` has no `/api/match`, so AI mode falls back to keyword matching there.

To publish (as a Cloudflare Worker, not Pages): `npx wrangler@4 deploy`, then `npx wrangler@4 secret put GEMINI_API_KEY`.
