/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Traduccions: que no hi falti ni hi sobri cap text i que tots els espais {…} hi siguin. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { IDIOMES, dataCurta, llistaAmb, llistaDe, posaIdioma, tr, trn } from '../js/idioma.js';
import { empremta, mutuesEnParaules, novaPregunta, nouSociograma, validaFitxer } from '../js/domini.js';
import { PLANTILLES, clauNostra, posaEnLlengua, preguntesDe } from '../js/plantilles.js';

const js = new URL('../js/', import.meta.url);
const codis = Object.keys(IDIOMES).filter(c => c !== 'ca');
const textos = Object.fromEntries(await Promise.all(codis.map(async c => [c, (await import(new URL(`idiomes/${c}.js`, js))).default])));

/* Els textos que passen per tr, trn, trh o perTraduir, també dins d'un «a ? b : c». No són textos els que es comparen (=== 'x') ni els de dins d'un objecte o d'una altra crida. */
function claus(codi) {
  const surt = [];
  for (const crida of codi.matchAll(/(?<![\w.$])(?:tr|trn|trh|perTraduir)\(/g)) {
    let i = crida.index + crida[0].length, fons = 0;
    while (fons >= 0) {
      const c = codi[i];
      if (c === "'" || c === '"' || c === '`') {
        const inici = i++;
        while (codi[i] !== c) i += codi[i] === '\\' ? 2 : 1;
        if (!fons && c === "'" && !/[=!]==\s*$/.test(codi.slice(Math.max(0, inici - 6), inici)) && !/^\s*[!=]==/.test(codi.slice(i + 1, i + 6))) surt.push(codi.slice(inici + 1, i).replace(/\\(.)/g, '$1'));
      } else if ('([{'.includes(c)) fons++;
      else if (')]}'.includes(c)) fons--;
      i++;
    }
  }
  return surt;
}
const alCodi = new Map();
for (const f of readdirSync(js).filter(n => n.endsWith('.js') && n !== 'idioma.js')) claus(readFileSync(new URL(f, js), 'utf8')).forEach(t => alCodi.set(t, f));

test('cada idioma del selector té el seu fitxer, i cap fitxer no hi sobra', () => {
  codis.forEach(c => assert.ok(existsSync(new URL(`idiomes/${c}.js`, js)), c));
  assert.deepEqual(readdirSync(new URL('idiomes/', js)).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort(), [...codis].sort());
});

test('no hi falta cap text de l’app, ni n’hi sobra cap', () => {
  assert.ok(alCodi.size > 700, `només s’han trobat ${alCodi.size} textos`);
  for (const c of codis) {
    assert.deepEqual([...alCodi].filter(([t]) => !Object.hasOwn(textos[c], t)).map(([t, f]) => `${f}: ${t}`), [], `falten a ${c}`);
    assert.deepEqual(Object.keys(textos[c]).filter(t => !alCodi.has(t)), [], `sobren a ${c}`);
  }
});

test('cada traducció conserva els espais {…} i està ben escrita per fora', () => {
  const espais = (t) => (t.match(/\{\w+\}/g) || []).sort().join();
  for (const c of codis) {
    for (const [clau, t] of Object.entries(textos[c])) {
      assert.equal(espais(t), espais(clau), `${c}: ${clau}`);
      assert.ok(t && t === t.trim() && !/ {2}|['"]/.test(t), `${c}: ${t}`);
    }
  }
});

test('les preguntes de l’app canvien de llengua i continuen sent les mateixes; les del docent no es toquen', async () => {
  const nostres = [...new Set(PLANTILLES.flatMap(p => p.preguntes.map(q => q.text)))];
  for (const c of codis) assert.equal(new Set(nostres.map(t => textos[c][t])).size, nostres.length, c);
  await posaIdioma('ca');
  const meva = 'Una pregunta del docent';
  const soc = nouSociograma({ alumnes: ['a', 'b', 'c'].map(id => ({ id, nom: id })), preguntes: [...preguntesDe('completa'), novaPregunta({ text: meva })] });
  const [versio, originals] = [empremta(soc), soc.preguntes.map(q => q.text)];
  for (const c of [...codis, 'ca']) {
    await posaIdioma(c);
    assert.equal(posaEnLlengua(soc), true, c);
    assert.deepEqual(soc.preguntes.map(q => q.text), originals.map(t => (t === meva ? t : tr(t))), c);
    assert.equal(posaEnLlengua(soc), false, 'ja hi és');
    /* L'alumnat que està responent no ha de perdre les tries perquè el docent canviï de llengua. */
    assert.equal(empremta(soc), versio, c);
    nostres.forEach(t => assert.equal(clauNostra(tr(t)), t, `${c}: ${t}`));
  }
  /* Si el docent en canvia el text, ja és seva. */
  const q = soc.preguntes[0];
  q.text += ' Digue’n tres.';
  q.ca = clauNostra(q.text);
  assert.equal(q.ca, null);
  assert.notEqual(empremta(soc), versio);
  /* La còpia conserva quines són de l'app; les d'abans de les traduccions no ho deien i eren totes en català. */
  const copia = (s) => validaFitxer(JSON.parse(JSON.stringify({ tipus: 'sociograma', versio: 1, sociograma: s })));
  assert.deepEqual(copia(soc).preguntes, soc.preguntes);
  const antic = copia({ ...soc, preguntes: soc.preguntes.map(({ ca, ...x }) => x) });
  await posaIdioma('es');
  posaEnLlengua(antic);
  assert.deepEqual(antic.preguntes.map(x => x.ca), soc.preguntes.map(x => x.ca));
  assert.equal(antic.preguntes[1].text, tr(originals[1]));
  /* Amb respostes, es queden com es van fer. */
  soc.respostes.a = { quan: '', via: 'aqui', tries: {} };
  assert.equal(posaEnLlengua(soc), false);
  assert.equal(soc.preguntes[1].text, originals[1]);
});

test('llistes, dates, plurals i tant per cent segueixen cada llengua, també les que el navegador no sap', async () => {
  const surt = {};
  for (const c of [...codis, 'ca']) {
    assert.ok(await posaIdioma(c), c);
    surt[c] = [llistaDe(['Aina', 'Biel', 'Inés']), dataCurta('2027-03-05T12:00:00'), tr('{n} %', { n: 66 }), trn(0, '{n} persona', '{n} persones')];
    /* Amb elements de la pàgina hi ha d'haver les mateixes paraules que amb text. */
    assert.equal(llistaAmb([{ textContent: 'Aina' }, { textContent: 'Inés' }]).map(x => x.textContent ?? x).join(''), llistaDe(['Aina', 'Inés']), c);
    assert.equal(llistaDe(['Aina']), 'Aina', c);
  }
  assert.deepEqual(surt.ca, ['Aina, Biel i Inés', '5 de març del 2027', '66\u00a0%', '0 persones']);
  assert.deepEqual(surt.es.slice(0, 1), ['Aina, Biel e Inés']);
  assert.deepEqual(surt.eu, ['Aina, Biel eta Inés', '2027/03/05', '%\u00a066', '0 pertsona']);
  assert.deepEqual(surt.gl, ['Aina, Biel e Inés', '05/03/2027', '66\u00a0%', '0 persoas']);
  assert.equal(surt.fr[3], '0 personne');
});

test('una llengua que no hi és no canvia res', async () => {
  assert.ok(await posaIdioma('es'));
  assert.ok(await posaIdioma('xx'));
  assert.equal(tr('Esborra'), 'Esborra');
});

test('la frase de les eleccions mútues no s’allunya mai més de cinc punts del percentatge', async () => {
  await posaIdioma('ca');
  for (let pct = 5; pct <= 95; pct++) {
    const [a, b] = mutuesEnParaules(pct).match(/\d+/g).map(Number);
    assert.ok(Math.abs((100 * a) / b - pct) <= 5, `${pct}: ${mutuesEnParaules(pct)}`);
  }
  assert.equal(mutuesEnParaules(66), 'Aproximadament, 2 de cada 3 eleccions són mútues.');
  assert.equal(mutuesEnParaules(100), 'Totes les eleccions són mútues.');
});
