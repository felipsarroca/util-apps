// SPDX-License-Identifier: AGPL-3.0-or-later
// Serveix l'app i un Apps Script simulat: node tests/servidor-local.mjs 8124
// Obre http://localhost:8124/?servidor=http://localhost:8124/gas i demana un codi a /codi. Les dades només viuen en memòria.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { creaGas } from './gas-fals.mjs';

const port = Number(process.argv[2] || 8124);
const TIPUS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const ara = Date.now(); const h = 36e5; const iso = (t) => new Date(t).toISOString();
const base = Math.floor(ara / h) * h - (ara % h < 6e5 ? h : 0);
const gas = creaGas({
  esdeveniments: [
    { inici: iso(base), fi: iso(base + 2 * h), titol: 'Socials 3r.ESO' },
    { inici: iso(base + 2 * h), fi: iso(base + 3 * h), titol: 'STEAM' },
    { inici: iso(base - 24 * h), fi: iso(base - 23 * h), titol: 'Matemàtiques 4t.ESO-A' },
  ],
});
let retard = 0;
createServer(async (q, r) => {
  const url = new URL(q.url, 'http://x');
  if (url.pathname === '/codi') { r.end(gas.codi()); return; }
  if (url.pathname === '/retard') { retard = Number(url.searchParams.get('ms')); r.end('fet'); return; }
  if (url.pathname === '/full') { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(gas.files(url.searchParams.get('nom')))); return; }
  if (url.pathname === '/gas') {
    let cos = ''; for await (const t of q) cos += t;
    const resposta = gas.post(cos); if (retard) await new Promise((ok) => { setTimeout(ok, retard); });
    r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(resposta)); return;
  }
  const cami = decodeURIComponent(url.pathname).replace(/\/$/, '/index.html');
  try {
    if (cami.includes('..')) throw new Error('fora');
    const f = await readFile(new URL(`..${cami}`, import.meta.url));
    r.setHeader('Content-Type', TIPUS[cami.split('.').pop()] || 'application/octet-stream'); r.setHeader('Cache-Control', 'no-store'); r.end(f);
  } catch { r.statusCode = 404; r.end(); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/?servidor=http://localhost:${port}/gas`));
