// Generates gen/theme.css (CSS variables from theme/theme.json) and gen/data.json (album.json + photo manifest).
import { mkdirSync, writeFileSync } from 'node:fs';
import { readJson } from './lib/env.mjs';
import { buildData } from './lib/data.mjs';

const theme = readJson('theme/theme.json');
mkdirSync('gen', { recursive: true });
const kebab = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
let css = '/* generated from theme/theme.json — do not edit */\n:root{\n';
for (const [k, v] of Object.entries(theme.palette ?? {})) css += '  --c-' + kebab(k) + ': ' + v + ';\n';
for (const [k, v] of Object.entries(theme.motion ?? {})) css += '  --m-' + kebab(k) + ': ' + v + ';\n';
for (const [k, v] of Object.entries(theme.photo ?? {})) if (typeof v !== 'object') css += '  --ph-' + kebab(k) + ': ' + v + ';\n';
for (const [role, f] of Object.entries(theme.fonts ?? {})) css += '  --f-' + kebab(role) + ': ' + f.stack + ';\n';
css += '}\n';
writeFileSync('gen/theme.css', css);
writeFileSync('gen/lock.json', JSON.stringify(theme.lock ?? {}, null, 2));
writeFileSync('gen/data.json', JSON.stringify(buildData(), null, 1));
console.log('prepare: gen/theme.css, gen/lock.json, gen/data.json');
