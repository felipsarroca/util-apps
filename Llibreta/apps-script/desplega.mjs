// SPDX-License-Identifier: AGPL-3.0-or-later
// Puja el codi i actualitza els dos desplegaments (dades i entrada) conservant-ne les adreces.
// Ús, des d'aquesta carpeta: node desplega.mjs [usuari de clasp, per defecte «escola»]
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const usuari = (process.argv[2] || 'escola').replace(/[^\w-]/g, '');
const clasp = (ordre) => execSync(`clasp --user ${usuari} ${ordre}`, { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'inherit'] });
const MANIFEST = 'appsscript.json'; const IDS = '.desplegaments.json';
const original = readFileSync(MANIFEST, 'utf8');
const ids = existsSync(IDS) ? JSON.parse(readFileSync(IDS, 'utf8')) : {};
const ACCES = { entrada: { executeAs: 'USER_ACCESSING', access: 'MYSELF' }, dades: { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' } };

try {
  for (const [nom, webapp] of Object.entries(ACCES)) {
    // Cada desplegament es queda amb l'accés que hi havia al manifest quan se'n va crear la versió.
    writeFileSync(MANIFEST, `${JSON.stringify({ ...JSON.parse(original), webapp }, null, 2)}\n`);
    // --force només evita la pregunta interactiva pel canvi de manifest; la font del projecte és sempre aquesta carpeta.
    clasp('push --force');
    const versio = clasp(`create-version "${nom}"`).match(/(\d+)/)?.[1];
    const sortida = clasp(`${ids[nom] ? `update-deployment ${ids[nom]}` : 'create-deployment'} -V ${versio} -d "${nom}"`);
    ids[nom] ||= sortida.match(/AKfy[\w-]+/)?.[0];
    if (!ids[nom]) throw new Error(`No he pogut llegir l'identificador del desplegament «${nom}».`);
    writeFileSync(IDS, JSON.stringify(ids, null, 2));
    console.log(`${nom}: versió ${versio} desplegada`);
  }
} finally { writeFileSync(MANIFEST, original); }
