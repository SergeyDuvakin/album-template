import { defineConfig, type Plugin } from 'vite';
import { readFileSync, existsSync } from 'node:fs';

// Album plugin: fills index.html placeholders from theme/theme.json and serves gen/data.json in dev.
function album(): Plugin {
  const theme = () => JSON.parse(readFileSync('theme/theme.json', 'utf8'));
  return {
    name: 'album',
    transformIndexHtml(html) {
      const m = theme().meta ?? {};
      const e = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      return html
        .replaceAll('%ALBUM_TITLE%', e(m.title ?? 'Альбом'))
        .replaceAll('%ALBUM_DESCRIPTION%', e(m.description ?? ''))
        .replaceAll('%ALBUM_THEME_COLOR%', e(m.themeColor ?? '#000000'))
        .replaceAll('%ALBUM_LANG%', e(m.lang ?? 'ru'));
    },
    configureServer(server) {
      server.middlewares.use('/data.json', (_req, res) => {
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end(existsSync('gen/data.json') ? readFileSync('gen/data.json') : '{}');
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [album()],
  build: { target: 'safari15', assetsInlineLimit: 0, sourcemap: false, cssCodeSplit: false },
  server: { host: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
