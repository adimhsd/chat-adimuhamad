// scripts/generate-icons.js
// Jalankan: node scripts/generate-icons.js
// Menghasilkan seluruh ikon PWA dan favicon.ico Sontoloyo AI dengan tema Ubuntu Yaru
// (linear-gradient 135deg #E95420 -> #77216F + siluet fa-robot putih).

import sharp from 'sharp';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const OUTPUT_DIR = join(__dirname, '../public/icons');
const APP_ICON_FILE = join(__dirname, '../src/app/icon.png');
const FAVICON_FILE = join(__dirname, '../src/app/favicon.ico');
const ANY_SIZES = [72, 96, 128, 144, 152, 180, 192, 384, 512];
const MASKABLE_SIZES = [192, 512];
const FAVICON_SIZES = [16, 32, 48, 64];
const APPLE_TOUCH_SIZE = 180;

/**
 * Membangun SVG 512x512 dengan latar Ubuntu Yaru gradient dan ikon robot putih.
 * @param {object} opts
 * @param {number} opts.cornerRadius - Radius sudut latar (0 untuk full-bleed).
 * @param {number} opts.robotScale - Skala siluet robot terhadap kanvas 512x512.
 */
function buildIconSvg({ cornerRadius, robotScale }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E95420" />
      <stop offset="100%" stop-color="#77216F" />
    </linearGradient>
    <mask id="robot-mask">
      <rect width="512" height="512" fill="#000000" />
      <g transform="translate(256 256) scale(${robotScale}) translate(-256 -251)">
        <!-- Antena -->
        <circle cx="256" cy="78" r="28" fill="#FFFFFF" />
        <rect x="238" y="98" width="36" height="58" rx="6" fill="#FFFFFF" />
        <!-- Telinga kiri & kanan -->
        <rect x="0" y="256" width="68" height="100" rx="26" fill="#FFFFFF" />
        <rect x="444" y="256" width="68" height="100" rx="26" fill="#FFFFFF" />
        <!-- Kepala -->
        <rect x="64" y="152" width="384" height="300" rx="64" fill="#FFFFFF" />
        <!-- Mata (lubang transparan menampilkan gradien) -->
        <circle cx="176" cy="264" r="34" fill="#000000" />
        <circle cx="336" cy="264" r="34" fill="#000000" />
        <!-- Mulut 3 bilah (lubang transparan menampilkan gradien) -->
        <rect x="168" y="344" width="40" height="48" rx="14" fill="#000000" />
        <rect x="236" y="344" width="40" height="48" rx="14" fill="#000000" />
        <rect x="304" y="344" width="40" height="48" rx="14" fill="#000000" />
      </g>
    </mask>
  </defs>
  <rect width="512" height="512" rx="${cornerRadius}" ry="${cornerRadius}" fill="url(#bg)" />
  <rect width="512" height="512" fill="#FFFFFF" mask="url(#robot-mask)" />
</svg>`;
}

/**
 * Mengemas array PNG buffer menjadi file ICO multi-resolusi standar.
 * @param {Array<{size: number, data: Buffer}>} images
 */
function buildIcoBuffer(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = icon
  header.writeUInt16LE(images.length, 4); // image count

  const dirEntries = [];
  let offset = 6 + images.length * 16;

  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // colorCount
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bitCount
    entry.writeUInt32LE(data.length, 8); // bytesInRes
    entry.writeUInt32LE(offset, 12); // imageOffset
    dirEntries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...images.map((i) => i.data)]);
}

async function renderPng(svg, size, outputPath) {
  await sharp(Buffer.from(svg), { density: 300 })
    .resize(size, size, { fit: 'contain' })
    .png()
    .toFile(outputPath);
  console.log(`✅ Generated: ${outputPath}`);
}

async function generateIcons() {
  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`✅ Folder dibuat: ${OUTPUT_DIR}`);
  }

  console.log('🎨 Membuat ikon PWA & favicon Sontoloyo AI (Ubuntu Yaru gradient #E95420 -> #77216F)...\n');

  const anySvg = buildIconSvg({ cornerRadius: 104, robotScale: 0.56 });
  const maskableSvg = buildIconSvg({ cornerRadius: 0, robotScale: 0.44 });
  const appleTouchSvg = buildIconSvg({ cornerRadius: 0, robotScale: 0.54 });

  // 1. Any icons (rounded square, matching Navbar badge)
  await renderPng(anySvg, 512, APP_ICON_FILE);
  for (const size of ANY_SIZES) {
    await renderPng(anySvg, size, join(OUTPUT_DIR, `icon-${size}x${size}.png`));
  }

  // 2. Maskable icons (full-bleed, safe inside Android 80% circular safe zone)
  for (const size of MASKABLE_SIZES) {
    await renderPng(maskableSvg, size, join(OUTPUT_DIR, `icon-${size}x${size}-maskable.png`));
  }

  // 3. Apple touch icon (full-bleed, no transparent corners)
  await renderPng(appleTouchSvg, APPLE_TOUCH_SIZE, join(OUTPUT_DIR, 'apple-touch-icon.png'));

  // 4. Multi-resolution favicon.ico (16, 32, 48, 64)
  const faviconImages = [];
  for (const size of FAVICON_SIZES) {
    const data = await sharp(Buffer.from(anySvg), { density: 300 })
      .resize(size, size, { fit: 'contain' })
      .png()
      .toBuffer();
    faviconImages.push({ size, data });
  }
  writeFileSync(FAVICON_FILE, buildIcoBuffer(faviconImages));
  console.log(`✅ Generated: ${FAVICON_FILE} (${FAVICON_SIZES.join(', ')}px)`);

  console.log('\n🎉 Selesai! Semua ikon PWA dan favicon.ico berhasil dibuat.');
}

generateIcons().catch((err) => {
  console.error('❌ Gagal membuat ikon:', err);
  process.exit(1);
});
