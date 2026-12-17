# Noël Lumière — 3D Christmas Countdown

An interactive 3D winter sanctuary and real-time Christmas countdown built with **Next.js 16**, **Three.js**, **TypeScript**, and **Tailwind CSS**, ready for zero-config deployment on **Vercel**.

## Highlights

- **Custom Three.js Winter Scene**:
  - Multi-tiered sculpted evergreen Christmas tree with frosted boughs, metallic champagne-gold garland, 260 twinkling HDR fairy lights, 78 clearcoat glass & crystal ornaments, and a beveled Bethlehem crown star.
  - Procedural **Aurora Borealis** and twinkling starfield GLSL sky dome framed by distant snow-capped mountain silhouettes.
  - Sculpted snow meadow with view-dependent ice-crystal micro-glints, frozen mirror pond, instanced Nordic pines, and warm flickering wrought-iron lanterns.
  - GPU-simulated snowfall (up to 3,400 bokeh flakes) and rising hearth embers.
  - **Selective HDR Bloom** (`EffectComposer` + `UnrealBloomPass` + `OutputPass` with ACES Filmic tone mapping) and procedural `PMREMGenerator` environment reflections.
- **Interactive Wish Comets**: Click anywhere in the 3D clearing, press `Space`, or click **Send a Wish** to launch a golden comet spiraling up the tree into an alpine starburst.
- **Precision Timezone Countdown**: Exact DST-safe midnight December 25 calculation across Local Time, UTC, New York, London, Paris, Seoul, Tokyo, and Sydney, plus a Christmas Day celebration mode.
- **Procedural Web Audio Soundscape**: Synthesized celesta music-box arpeggio, winter wind bed, and convolution hall reverb with zero external audio assets.

## Development & Verification

```bash
npm install
npm run dev
```

Checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Deploying to Vercel

Deploy directly by importing the repository in Vercel or running:

```bash
npx vercel --prod
```

Framework Preset: **Next.js** (zero custom server configuration required; `VERCEL_PROJECT_PRODUCTION_URL` and `VERCEL_URL` are used automatically for OpenGraph metadata).
