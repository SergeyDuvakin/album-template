# album-template

Шаблон личных сайтов-альбомов: **Vite + TypeScript**, данные в `album.json`, стиль в `theme/`, фотопайплайн (EXIF-поворот, вырезание метаданных, AVIF/WebP + srcset, LQIP, без кропа лиц), моушн-примитивы (только transform/opacity), замок с паролем (AES-GCM + PBKDF2, всё шифруется при сборке), PWA, `noindex`, тесты Playwright WebKit (iPhone 11) и CI.

> Агентам: начинайте с **[AGENTS.md](AGENTS.md)**. Шаблоны ТЗ и стиль-гайда — в `docs/`.

```bash
npm ci && npx playwright install --with-deps webkit
npm run dev                                   # пример «Тёплая плёнка»
npm run build && npm test                     # открытый режим
ALBUM_PASSWORD=1234 npm run build && ALBUM_PASSWORD=1234 npm test   # под замком (демо-код 1234)
```

Новый альбом: `gh repo create SergeyDuvakin/album-<slug> --private --template SergeyDuvakin/album-template --clone`.

Фото-примеры в `photos/` сгенерированы (`npm run placeholders`), людей на них нет. Шрифты Manrope, Caveat, Great Vibes — SIL OFL (через @fontsource).
