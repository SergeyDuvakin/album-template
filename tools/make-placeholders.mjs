// Creates example photos in photos/ (abstract warm scenes, no people). One has EXIF orientation=6 and fake GPS
// so the pipeline tests can prove that rotation is applied and metadata is stripped.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
mkdirSync('photos', { recursive: true });
const pal = [['#ff9a8b', '#ff6a88', '#2b1a3a'], ['#fbc2eb', '#a6c1ee', '#24324f'], ['#fddb92', '#d1fdff', '#3a4b5c'], ['#f6d365', '#fda085', '#40202f'],
  ['#a1c4fd', '#c2e9fb', '#1f2d4a'], ['#ffecd2', '#fcb69f', '#3b2a2a'], ['#84fab0', '#8fd3f4', '#173a3a'], ['#e0c3fc', '#8ec5fc', '#2a2350']];
for (let i = 0; i < pal.length; i++) {
  const [a, b, c] = pal[i]; const w = i === 3 ? 1600 : 1200, h = i === 3 ? 1200 : 1600;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>'
    + '<radialGradient id="s" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>'
    + '<rect width="100%" height="100%" fill="url(#g)"/><circle cx="' + (w * .7) + '" cy="' + (h * .3) + '" r="' + (w * .18) + '" fill="url(#s)"/>'
    + '<path d="M0 ' + (h * .72) + ' Q ' + (w * .3) + ' ' + (h * .6) + ' ' + (w * .55) + ' ' + (h * .74) + ' T ' + w + ' ' + (h * .7) + ' V ' + h + ' H 0 Z" fill="' + c + '" opacity=".85"/>'
    + '<text x="50%" y="' + (h * .88) + '" font-family="sans-serif" font-size="' + (w * .06) + '" fill="#fff" text-anchor="middle" opacity=".8">пример ' + (i + 1) + '</text></svg>';
  let img = sharp(Buffer.from(svg));
  if (i === 3) img = img.rotate(-90).withExif({ IFD0: { Make: 'TestCam', Orientation: '6' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '55/1 45/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '37/1 37/1 0/1' } });
  await img.jpeg({ quality: 88 }).toFile('photos/example-' + (i + 1) + '.jpg');
}
console.log('placeholders: photos/example-1..8.jpg');
