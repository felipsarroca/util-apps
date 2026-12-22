// SPDX-License-Identifier: AGPL-3.0-or-later
// Lector mínim de fitxers .xlsx (un ZIP amb XML a dins). Tot passa al navegador: el fitxer no s'envia enlloc.

async function descomprimeix(bytes) {
  const flux = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flux).arrayBuffer());
}

async function llegeixZip(buffer) {
  const v = new DataView(buffer); const bytes = new Uint8Array(buffer);
  let fi = buffer.byteLength - 22;
  while (fi >= 0 && v.getUint32(fi, true) !== 0x06054b50) fi--;
  if (fi < 0) throw new Error('El fitxer no és un Excel (.xlsx) vàlid.');
  const total = v.getUint16(fi + 10, true); let p = v.getUint32(fi + 16, true);
  const text = new TextDecoder(); const entrades = new Map();
  for (let i = 0; i < total; i++) {
    const metode = v.getUint16(p + 10, true); const mida = v.getUint32(p + 20, true);
    const [ln, le, lc] = [28, 30, 32].map((o) => v.getUint16(p + o, true));
    const local = v.getUint32(p + 42, true);
    entrades.set(text.decode(bytes.subarray(p + 46, p + 46 + ln)), { metode, mida, local });
    p += 46 + ln + le + lc;
  }
  return async (nom) => {
    const e = entrades.get(nom); if (!e) return null;
    const ini = e.local + 30 + v.getUint16(e.local + 26, true) + v.getUint16(e.local + 28, true);
    const cos = bytes.subarray(ini, ini + e.mida);
    return text.decode(e.metode === 8 ? await descomprimeix(cos) : cos);
  };
}

const ENTITATS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const net = (t) => t.replace(/&(#x?[0-9a-f]+|\w+);/gi, (tot, e) => (e[0] === '#'
  ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITATS[e] ?? tot));
const atribut = (tag, nom) => { const m = tag.match(new RegExp(`(?:^|\\s)${nom}="([^"]*)"`)); return m ? net(m[1]) : ''; };
const textos = (xml) => net([...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));

/** Retorna [{ nom, celles: { 'B10': 'text' } }], un element per full. */
export async function llegeixXlsx(buffer) {
  const obre = await llegeixZip(buffer);
  const llibre = await obre('xl/workbook.xml');
  if (!llibre) throw new Error('El fitxer no és un Excel (.xlsx) vàlid.');
  const rels = await obre('xl/_rels/workbook.xml.rels') || '';
  const rutes = Object.fromEntries([...rels.matchAll(/<Relationship\s[^>]*>/g)].map(([t]) => [atribut(t, 'Id'), atribut(t, 'Target')]));
  const compartides = [...(await obre('xl/sharedStrings.xml') || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textos(m[1]));
  const fulls = [];
  for (const [tag] of llibre.matchAll(/<sheet\s[^>]*>/g)) {
    const ruta = rutes[atribut(tag, 'r:id')] || '';
    const xml = await obre(ruta.startsWith('/') ? ruta.slice(1) : `xl/${ruta}`);
    if (!xml) continue;
    const celles = {};
    for (const m of xml.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      if (!m[2]) continue;
      const tipus = atribut(m[1], 't');
      const v = m[2].match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1];
      const valor = tipus === 's' ? compartides[Number(v)] : tipus === 'inlineStr' ? textos(m[2]) : v === undefined ? '' : net(v);
      if (valor !== undefined && valor !== '') celles[atribut(m[1], 'r')] = valor;
    }
    fulls.push({ nom: atribut(tag, 'name'), celles });
  }
  return fulls;
}
