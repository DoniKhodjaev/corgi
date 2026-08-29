#!/usr/bin/env node
/*
 * Downloads the Higgsfield-generated corgi sprites listed in
 * assets/manifest.js into assets/sprites/.
 *
 * Runs automatically on `npm install` (postinstall). Failures are not
 * fatal: the app can also stream sprites straight from the CDN, or draw
 * built-in fallback graphics when fully offline.
 *
 * Usage:
 *   node scripts/fetch-assets.js          # download missing files
 *   node scripts/fetch-assets.js --force  # re-download everything
 */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'sprites');
const FORCE = process.argv.includes('--force');

function get(url, redirectsLeft) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    const req = mod.get(url, { timeout: 25000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        if (redirectsLeft <= 0) return reject(new Error('too many redirects'));
        return resolve(get(new URL(res.headers.location, url).toString(), redirectsLeft - 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('HTTP ' + res.statusCode));
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

async function main() {
  let manifest;
  try {
    manifest = require(path.join(ROOT, 'assets', 'manifest.js'));
  } catch (e) {
    console.error('[corgi] cannot read manifest:', e.message);
    process.exit(0);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const entries = Object.entries(manifest.sprites || {});
  let ok = 0, skipped = 0, failed = 0;

  for (const [name, url] of entries) {
    const file = path.join(OUT_DIR, name + '.png');
    if (!FORCE && fs.existsSync(file) && fs.statSync(file).size > 0) {
      skipped++;
      continue;
    }
    try {
      const buf = await get(url, 4);
      if (buf.length < 100) throw new Error('suspiciously small response');
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, file);
      ok++;
      console.log('[corgi] downloaded', name + '.png', '(' + Math.round(buf.length / 1024) + ' KB)');
    } catch (e) {
      failed++;
      console.warn('[corgi] failed to download', name + ':', e.message);
    }
  }

  console.log(`[corgi] sprites: ${ok} downloaded, ${skipped} already present, ${failed} failed`);
  if (failed > 0) {
    console.warn('[corgi] Не все спрайты скачались. Приложение всё равно запустится:');
    console.warn('[corgi] оно попробует загрузить их с CDN при старте или нарисует запасную графику.');
  }
  process.exit(0); // never break `npm install`
}

main().catch((e) => {
  console.warn('[corgi] fetch-assets error:', e.message);
  process.exit(0);
});
