// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Dades personals que poden sortir en una captura: correus, telèfons, DNI/NIE, IBAN i targetes.
 * Només es busquen en local, en el moment de la captura, per proposar a l'editor de difuminar-les.
 */

const PATTERNS: Array<{ re: RegExp; ok?: (m: string) => boolean }> = [
  // Correu electrònic
  { re: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.[\p{L}]{2,}/gu },
  // IBAN (ES12 3456 7890 ...)
  { re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, ok: (m) => m.replace(/\s/g, '').length >= 15 },
  // Targeta bancària (13-19 xifres que superen la prova de Luhn)
  { re: /(?<!\d|\d[.,])\d(?:[ -]?\d){12,18}(?!\d|[.,]\d)/g, ok: (m) => luhn(m.replace(/\D/g, '')) },
  // DNI/NIF i NIE
  { re: /\b(?:\d{8}|[XYZ]-?\d{7})-?[A-HJ-NP-TV-Z]\b/g },
  // Telèfon (9 xifres que comencen per 6, 7, 8 o 9, amb prefix internacional opcional)
  { re: /(?<!\d|\d[.,]|\+)(?:\+\d{2,3}[ .]?)?[6789](?:[ .-]?\d){8}(?!\d|[.,]\d)/g },
];

function luhn(digits: string): boolean {
  if (digits.length < 13 || /^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = +digits[digits.length - 1 - i];
    if (i % 2) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Trams [inici, final) del text que semblen dades personals, ordenats i sense encavalcaments. */
export function personalSpans(text: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const { re, ok } of PATTERNS) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      if (ok && !ok(m[0])) continue;
      const a = m.index!;
      const b = a + m[0].length;
      if (!out.some(([x, y]) => a < y && b > x)) out.push([a, b]);
    }
  }
  return out.sort((p, q) => p[0] - q[0]);
}
