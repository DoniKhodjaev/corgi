/*
 * Единый источник данных о спрайтах (UMD):
 *  - в браузере/Electron-рендерере даёт window.CORGI_MANIFEST (обычный <script>,
 *    работает и по file://, где fetch() недоступен);
 *  - в Node (scripts/fetch-assets.js) — module.exports.
 *
 * Спрайты сгенерированы через Higgsfield: Nano Banana Pro (генерация персонажа
 * по референсу, 8 поз в едином стиле) + Image Background Remover (прозрачный фон).
 */
(function (root, manifest) {
  if (typeof module !== 'undefined' && module.exports) module.exports = manifest;
  else root.CORGI_MANIFEST = manifest;
})(typeof window !== 'undefined' ? window : globalThis, {
  generator: 'Higgsfield — Nano Banana Pro (text-to-image, character reference) + Image Background Remover',
  generated_at: '2026-08-29',
  jobs: {
    idle: 'd5435396-7d38-4157-b75f-ade7bf529700',
    walk1: '1153bcf2-2d58-4ed3-b0af-ef25dc1979bc',
    walk2: '944ff55b-f44b-4f25-8295-d10c7a27c41c',
    run1: 'fe381599-8902-4eec-b09f-b0a058164d08',
    run2: '0c98e920-cc34-46b8-82d5-25e5e3d03016',
    sit: '809254c7-ebdd-4d7e-9d4e-817c5e4f794c',
    sleep: '59ad1ea7-4e5c-4e2c-b9f1-a04d8b6233dd',
    bark: 'cdf391b5-6d8c-4101-863e-8e546cb8db23'
  },
  sprites: {
    idle: 'https://d8j0ntlcm91z4.cloudfront.net/user_3F1c03s2WaTY3xQ14hJhTVodruI/hf_20260829_145238_d5435396-7d38-4157-b75f-ade7bf529700.png',
    walk1: 'https://d8j0ntlcm91z4.cloudfront.net/user_3F1c03s2WaTY3xQ14hJhTVodruI/hf_20260829_145239_1153bcf2-2d58-4ed3-b0af-ef25dc1979bc.png',
    walk2: 'https://d8j0ntlcm91z4.cloudfront.net/user_3F1c03s2WaTY3xQ14hJhTVodruI/hf_20260829_145240_944ff55b-f44b-4f25-8295-d10c7a27c41c.png',
    run1: 'https://d8j0ntlcm91z4.cloudfront.net/user_3F1c03s2WaTY3xQ14hJhTVodruI/hf_20260829_145241_fe381599-8902-4eec-b09f-b0a058164d08.png',
    run2: 'https://d8j0ntlcm91z4.cloudfront.net/user_3F1c03s2WaTY3xQ14hJhTVodruI/hf_20260829_145242_0c98e920-cc34-46b8-82d5-25e5e3d03016.png',
    sit: 'https://d8j0ntlcm91z4.cloudfront.net/user_3F1c03s2WaTY3xQ14hJhTVodruI/hf_20260829_145243_809254c7-ebdd-4d7e-9d4e-817c5e4f794c.png',
    sleep: 'https://d8j0ntlcm91z4.cloudfront.net/user_3F1c03s2WaTY3xQ14hJhTVodruI/hf_20260829_145245_59ad1ea7-4e5c-4e2c-b9f1-a04d8b6233dd.png',
    bark: 'https://d8j0ntlcm91z4.cloudfront.net/user_3F1c03s2WaTY3xQ14hJhTVodruI/hf_20260829_145246_cdf391b5-6d8c-4101-863e-8e546cb8db23.png'
  }
});
