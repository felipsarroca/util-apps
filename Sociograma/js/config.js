/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Enllaç curt per entrar-hi. Si és buit, es mostra l'adreça real de l'app. */
export const ADRECA_CURTA = '';

/* Identificador de les sales al servidor de senyalització de PeerJS. */
export const PREFIX_SALA = 'cat-sociograma-v1-';

/* Servidors per travessar xarxes tancades. null = els que PeerJS porta de sèrie. */
export const SERVIDORS_ICE = null;

const base = () => location.origin + location.pathname.replace(/index\.html$/, '');
export const adrecaVisible = () => ADRECA_CURTA || (location.host + location.pathname).replace(/index\.html$/, '').replace(/\/$/, '');
export const adrecaSala = (codi) => `${ADRECA_CURTA ? `https://${ADRECA_CURTA}` : base()}#${codi}`;
export const codiBonic = (codi) => `${codi.slice(0, 3)} ${codi.slice(3)}`;
