// Draws the app's icons from the one source logo (web/public/icons/icon.svg), each at the size it's
// shown at, as WebP (smaller) and PNG (for what doesn't take WebP: iOS home screens, older browsers).
// Rendered by Chromium (Playwright's), so the result matches what browsers draw.
//
//   node web/scripts/make-icons.mjs      (after changing icon.svg; the outputs are committed)
import { chromium } from '@playwright/test';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ICONS = path.resolve(import.meta.dirname, '../public/icons');
const PUBLIC = path.resolve(import.meta.dirname, '../public');
const svg = readFileSync(path.join(ICONS, 'icon.svg'), 'utf8');

/** [file, size, formats]. The maskable icon is the same art: its background is full-bleed and the mark sits inside the safe zone. */
const OUTPUTS = [
  ['icons/icon-192', 192, ['png', 'webp']],
  ['icons/icon-512', 512, ['png', 'webp']],
  ['icons/maskable-512', 512, ['png', 'webp']],
  ['icons/apple-touch-icon', 180, ['png']], // iOS only takes PNG
  ['favicon', 32, ['png']], // for browsers without SVG favicons
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, formats] of OUTPUTS) {
  for (const format of formats) {
    const dataUrl = await page.evaluate(
      async ({ svg, size, format }) => {
        const img = new Image();
        img.src = `data:image/svg+xml;base64,${btoa(svg)}`;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        canvas.getContext('2d').drawImage(img, 0, 0, size, size);
        // WebP at 90%: visually identical for flat art, and smaller than PNG (lossless WebP isn't, with
        // anti-aliased edges).
        return canvas.toDataURL(`image/${format}`, 0.9);
      },
      { svg, size, format },
    );
    const file = path.join(PUBLIC, `${name}.${format}`);
    writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`${name}.${format}`.padEnd(32), `${size}×${size}`.padEnd(10), `${statSync(file).size} bytes`);
  }
}
await browser.close();
