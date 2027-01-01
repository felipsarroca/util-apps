/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Enllaç curt per entrar-hi i lloc on porta. Des de qualsevol altra adreça (una còpia de l'app o proves en local)
   portaria a una altra banda: llavors es mostra l'adreça real. */
export const ADRECA_CURTA = 'ja.cat/sociograma';
const ON_PORTA = 'https://felipsarroca.github.io/util-apps/Sociograma/';

/* Identificador de les sales al servidor de senyalització de PeerJS. */
export const PREFIX_SALA = 'cat-sociograma-v1-';

/* Servidors per travessar xarxes tancades. Els de PeerJS ja no existeixen: sense aquests, on la connexió directa no es pot fer,
   ningú no entra a la sala. El de Google només diu a cada navegador la seva adreça; el de Metered fa de pont, i només quan cal.
   La credencial és pròpia de l'app i és visible per força: només serveix per gastar la quota mensual, no per llegir res.
   «standard» va amb tots els plans; «global», només amb el de prova i els de pagament.
   No n'hi posis cinc o més: el Firefox avisa que alenteixen la connexió. */
const PONT = 'standard.relay.metered.ca';
export const SERVIDORS_ICE = [
  { urls: 'stun:stun.l.google.com:19302' },
  {
    urls: [`turn:${PONT}:80`, `turn:${PONT}:80?transport=tcp`, `turns:${PONT}:443?transport=tcp`],
    username: 'b8f7cbddb4917e35f2370ba2',
    credential: 'vhh4mda21sIoLuDz'
  }
];

const base = () => location.origin + location.pathname.replace(/index\.html$/, '');
const curta = () => ADRECA_CURTA && base() === ON_PORTA;
export const adrecaVisible = () => (curta() ? ADRECA_CURTA : base().replace(/^https?:\/\//, '').replace(/\/$/, ''));
export const adrecaSala = (codi) => `${curta() ? `https://${ADRECA_CURTA}` : base()}#${codi}`;
export const codiBonic = (codi) => `${codi.slice(0, 3)} ${codi.slice(3)}`;
