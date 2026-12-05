import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile('icons/doos-512.svg');
await mkdir('assets', { recursive: true });
await sharp(svg).resize(1024, 1024, { fit: 'contain' }).png().toFile('assets/icon-only.png');

const icon = await sharp(svg).resize(900, 900, { fit: 'contain' }).png().toBuffer();
const splashSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732"><rect width="100%" height="100%" fill="#071225"/></svg>');
const base = await sharp(splashSvg).composite([{ input: icon, gravity: 'centre' }]).png().toBuffer();
await writeFile('assets/splash.png', base);
console.log('Doos OS icon and splash assets generated.');
