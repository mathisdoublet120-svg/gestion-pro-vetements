const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const variant = process.env.APP_VARIANT || process.env.EXPO_PUBLIC_APP_VARIANT || 'studio';
const source = path.join(__dirname, '..', 'assets', 'icons', variant + '.svg');
const svg = fs.readFileSync(source);
const out = path.join(__dirname, '..', 'assets');
const background = { r: 7, g: 7, b: 7, alpha: 1 };

(async () => {
  // Foreground artwork is transparent and centered inside Android's safe icon area.
  await sharp(svg).resize(1024, 1024, { fit: 'contain' }).png().toFile(path.join(out, 'foreground-' + variant + '.png'));
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background } })
    .composite([{ input: svg, gravity: 'center' }])
    .png().toFile(path.join(out, 'icon-' + variant + '.png'));
  console.log('Generated centered ' + variant + ' app icons.');
})().catch(error => { console.error(error); process.exit(1); });
