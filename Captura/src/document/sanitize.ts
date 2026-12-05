// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Neteja l'HTML extret d'una pàgina abans de mostrar-lo: només es conserven les etiquetes i els atributs
 * que serveixen per llegir i imprimir (text, títols, llistes, taules, imatges, codi i fórmules MathML).
 */

const ALLOWED = new Set([
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'em', 'strong', 'b', 'i', 'u', 's', 'del', 'ins',
  'sub', 'sup', 'small', 'mark', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
  'hr', 'br', 'span', 'div', 'section', 'article', 'dl', 'dt', 'dd', 'abbr', 'cite', 'q', 'kbd', 'samp', 'var', 'time', 'details', 'summary', 'picture',
  // MathML
  'math', 'mi', 'mn', 'mo', 'ms', 'mtext', 'mrow', 'msup', 'msub', 'msubsup', 'mfrac', 'msqrt', 'mroot', 'mstyle', 'mspace', 'mtable', 'mtr', 'mtd',
  'munder', 'mover', 'munderover', 'mpadded', 'mphantom', 'menclose', 'semantics', 'annotation', 'mmultiscripts', 'mprescripts', 'none',
]);

/** Etiquetes que s'eliminen amb tot el seu contingut. */
const DROP = new Set(['script', 'style', 'noscript', 'template', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'select', 'textarea', 'nav', 'svg', 'canvas', 'video', 'audio', 'link', 'meta', 'source']);

const ATTRS: Record<string, string[]> = {
  a: ['href', 'title'],
  img: ['src', 'alt', 'title', 'width', 'height'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan', 'scope'],
  col: ['span'],
  colgroup: ['span'],
  ol: ['start', 'type'],
  time: ['datetime'],
  abbr: ['title'],
  section: ['data-role'],
  math: ['display', 'xmlns'],
  mo: ['stretchy', 'fence', 'separator', 'lspace', 'rspace', 'form'],
  mfrac: ['linethickness'],
  mstyle: ['displaystyle', 'scriptlevel'],
  mspace: ['width'],
  annotation: ['encoding'],
  mtd: ['columnspan', 'rowspan'],
  menclose: ['notation'],
};

function safeUrl(url: string, img: boolean): string | null {
  const u = url.trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (!img && /^mailto:/i.test(u)) return u;
  if (img && /^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i.test(u)) return u;
  return null;
}

export function sanitize(html: string): DocumentFragment {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const frag = tpl.content;
  const walk = (node: Node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child as Element;
      const tag = el.localName.toLowerCase();
      if (DROP.has(tag)) {
        el.remove();
        continue;
      }
      walk(el);
      if (!ALLOWED.has(tag)) {
        // Desembolcalla: es conserva el contingut
        el.replaceWith(...el.childNodes);
        continue;
      }
      const allowed = ATTRS[tag] ?? [];
      for (const attr of [...el.attributes]) {
        const name = attr.name.toLowerCase();
        if (!allowed.includes(name)) el.removeAttribute(attr.name);
      }
      if (tag === 'a') {
        const href = el.getAttribute('href');
        const ok = href ? safeUrl(href, false) : null;
        if (ok) {
          el.setAttribute('href', ok);
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        } else el.removeAttribute('href');
      }
      if (tag === 'img') {
        const src = el.getAttribute('src');
        const ok = src ? safeUrl(src, true) : null;
        if (!ok) {
          el.remove();
          continue;
        }
        el.setAttribute('src', ok);
        el.setAttribute('referrerpolicy', 'no-referrer');
        el.setAttribute('loading', 'eager');
      }
    }
  };
  walk(frag);
  // Elements buits que només fan nosa
  frag.querySelectorAll('p, div, span, section, figure').forEach((e) => {
    if (!e.textContent?.trim() && !e.querySelector('img, math, table, hr, br, pre')) e.remove();
  });
  return frag;
}
