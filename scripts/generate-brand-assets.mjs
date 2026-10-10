import fs from 'node:fs/promises';
import sharp from 'sharp';

const logo = await fs.readFile(new URL('../public/brand/logo.svg', import.meta.url), 'utf8');
const inner = logo.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const flame = inner.slice(0, inner.indexOf('<path d="M7.09592')) + inner.slice(inner.indexOf('<defs>'));
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#001d4b"/><svg x="14" y="8" width="36" height="48" viewBox="17 0 21 28">${flame}</svg></svg>`;
const out = (name) => new URL(`../public/${name}`, import.meta.url);
await fs.writeFile(out('favicon.svg'), icon);
for (const [name,size] of [['apple-touch-icon.png',180],['icon-192.png',192],['icon-512.png',512],['favicon-32.png',32]]) {
  await sharp(Buffer.from(icon)).resize(size,size).png().toFile(out(name).pathname);
}
const png = await sharp(Buffer.from(icon)).resize(32,32).png().toBuffer();
const ico = Buffer.alloc(22);
ico.writeUInt16LE(1,2); ico.writeUInt16LE(1,4); ico[6]=32; ico[7]=32;
ico.writeUInt16LE(1,10); ico.writeUInt16LE(32,12); ico.writeUInt32LE(png.length,14); ico.writeUInt32LE(22,18);
await fs.writeFile(out('favicon.ico'), Buffer.concat([ico,png]));
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><linearGradient id="bg"><stop stop-color="#07365a"/><stop offset="1" stop-color="#001d4b"/></linearGradient></defs><rect width="1200" height="630" fill="url(#bg)"/><path d="M900 -100C580 120 1320 280 880 740M1100 -100C780 120 1520 280 1080 740" stroke="#3ebfff" stroke-opacity=".14" stroke-width="2" fill="none"/><svg x="80" y="72" width="405" height="81" viewBox="0 0 135 27">${inner}</svg><g fill="white" font-family="Helvetica,Arial,sans-serif"><text x="80" y="302" font-size="64">Fuel for your next move.</text><text x="80" y="382" font-size="64">Across the UAE.</text><text x="80" y="472" font-size="24" fill="#b6d5eb">Bunkering · Petroleum Trading · Retail Fuel · Transportation</text><text x="80" y="560" font-size="22">yezfuel.com</text></g></svg>`;
await sharp(Buffer.from(card)).jpeg({quality:92}).toFile(out('og-image.jpg').pathname);
