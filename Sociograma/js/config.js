/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Enllaç curt per entrar-hi i lloc on porta. Des de qualsevol altra adreça (una còpia de l'app o proves en local)
   portaria a una altra banda: llavors es mostra l'adreça real. */
export const ADRECA_CURTA = 'ja.cat/sociograma';
const ON_PORTA = 'https://felipsarroca.github.io/util-apps/Sociograma/';

/* Identificador de les sales al servidor de senyalització de PeerJS. */
export const PREFIX_SALA = 'cat-sociograma-v1-';

/* Servidors per travessar xarxes tancades. null = els que PeerJS porta de sèrie. */
export const SERVIDORS_ICE = null;

const base = () => location.origin + location.pathname.replace(/index\.html$/, '');
const curta = () => ADRECA_CURTA && base() === ON_PORTA;
export const adrecaVisible = () => (curta() ? ADRECA_CURTA : base().replace(/^https?:\/\//, '').replace(/\/$/, ''));
export const adrecaSala = (codi) => `${curta() ? `https://${ADRECA_CURTA}` : base()}#${codi}`;
export const codiBonic = (codi) => `${codi.slice(0, 3)} ${codi.slice(3)}`;
