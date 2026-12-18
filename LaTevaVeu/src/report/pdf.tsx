// Informe «Així em veig» en un fitxer PDF, fet al navegador sense obrir el diàleg d'impressió.
// Cada pàgina és el mateix disseny A4 de la pantalla, convertit en imatge, amb una capa de text invisible a
// sobre perquè es pugui seleccionar, buscar, traduir i llegir amb un lector de pantalla.
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ReportPages, type ReportModel } from './Report'

const SCALE = 2 // 192 ppp
const A4 = { w: 595.28, h: 841.89 }

const toDataUrl = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error('No s’han pogut preparar els informes: falta un recurs de la pàgina.')
  const blob = await res.blob()
  return new Promise<string>((ok, ko) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => ko(r.error)
    r.readAsDataURL(blob)
  })
}

/** Dona temps al navegador sense dependre del temporitzador, que s'alenteix si la pestanya no és a la vista. */
const tick = () => new Promise<void>((ok) => {
  const c = new MessageChannel()
  c.port1.onmessage = () => {
    c.port1.close()
    ok()
  }
  c.port2.postMessage(0)
})

/** Estils de l'app i tipus de lletra incrustats: una imatge no pot carregar res de fora. */
let cssPromise: Promise<string> | null = null
function styles(): Promise<string> {
  cssPromise ??= (async () => {
    let own = ''
    for (const sheet of document.styleSheets) {
      try {
        for (const r of sheet.cssRules) if (!(r instanceof CSSFontFaceRule) && !(r instanceof CSSImportRule)) own += `${r.cssText}\n`
      } catch {
        /* full d'un altre origen (tipus de lletra): es tracta a part */
      }
    }
    let fonts = ''
    for (const l of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')) {
      const css = await (await fetch(l.href)).text()
      // Només el que fa falta: Nunito amb l'alfabet llatí, el ciríl·lic i el vietnamita (noms i respostes).
      for (const face of css.match(/@font-face\s*{[^}]*}/g) ?? []) {
        if (!/font-family:\s*'Nunito'/.test(face)) continue
        const url = /url\((https:[^)]+)\)/.exec(face)?.[1]
        if (url) fonts += face.replace(url, await fontData(url)) + '\n'
      }
    }
    return fonts + own
  })().catch((e) => {
    cssPromise = null
    throw e
  })
  return cssPromise
}
const fontCache = new Map<string, Promise<string>>()
const fontData = (url: string) => {
  if (!fontCache.has(url)) fontCache.set(url, toDataUrl(url))
  return fontCache.get(url)!
}
const imageCache = new Map<string, Promise<string>>()
const imageData = (url: string) => {
  if (!imageCache.has(url)) imageCache.set(url, toDataUrl(url))
  return imageCache.get(url)!
}

/** `em`: amplada de la paraula en Helvetica de mida 1. */
interface Word { text: string; x: number; y: number; w: number; h: number; em: number }

/** Paraules de la pàgina amb la posició, en punts de PDF. */
function wordsOf(page: HTMLElement): Word[] {
  const box = page.getBoundingClientRect()
  const k = A4.w / box.width
  const out: Word[] = []
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  const pen = document.createElement('canvas').getContext('2d')!
  pen.font = '100px Helvetica, Arial, sans-serif'
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    for (const m of (n.textContent ?? '').matchAll(/\S+/g)) {
      range.setStart(n, m.index)
      range.setEnd(n, m.index + m[0].length)
      const r = range.getBoundingClientRect()
      if (r.width && r.height) out.push({ text: m[0], x: (r.left - box.left) * k, y: (r.top - box.top) * k, w: r.width * k, h: r.height * k, em: pen.measureText(m[0]).width / 100 })
    }
  }
  return out
}

async function pageJpeg(page: HTMLElement, css: string): Promise<Uint8Array> {
  const clone = page.cloneNode(true) as HTMLElement
  clone.style.boxShadow = 'none'
  clone.style.margin = '0'
  for (const img of clone.querySelectorAll('img')) img.src = await imageData(new URL(img.getAttribute('src')!, document.baseURI).href)
  const w = 794
  const h = 1123
  const html = new XMLSerializer().serializeToString(clone)
  const style = new XMLSerializer().serializeToString(Object.assign(document.createElement('style'), { textContent: css }))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * SCALE}" height="${h * SCALE}" viewBox="0 0 ${w} ${h}"><foreignObject width="${w}" height="${h}">${style}${html}</foreignObject></svg>`
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = w * SCALE
  canvas.height = h * SCALE
  const g = canvas.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.86))
  if (!blob) throw new Error('El navegador no ha pogut crear el PDF.')
  return new Uint8Array(await blob.arrayBuffer())
}

// ---------- PDF ----------

const WIN: Record<string, number> = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 }
/** Text en la codificació del tipus Helvetica del PDF, en hexadecimal; el que no hi és, s'omet. */
export function winHex(s: string): string {
  let out = ''
  for (const ch of s.normalize('NFC')) {
    const c = ch.codePointAt(0)!
    const b = WIN[ch] ?? ((c >= 0x20 && c < 0x7f) || (c >= 0xa0 && c <= 0xff) ? c : undefined)
    if (b !== undefined) out += b.toString(16).padStart(2, '0')
  }
  return out
}

export interface PdfPage { jpeg: Uint8Array; width: number; height: number; words: Word[] }

/** Document PDF amb una imatge per pàgina i el text invisible (mode 3). */
export function buildPdf(pages: PdfPage[], title: string): Uint8Array {
  const enc = new TextEncoder()
  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let size = 0
  const put = (x: string | Uint8Array) => {
    const b = typeof x === 'string' ? enc.encode(x) : x
    parts.push(b)
    size += b.length
  }
  const obj = (n: number, body: () => void) => {
    offsets[n] = size
    put(`${n} 0 obj\n`)
    body()
    put('\nendobj\n')
  }
  const utf16 = [...`\ufeff${title}`].flatMap((c) => c.split('')).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')
  put('%PDF-1.4\n%')
  put(new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))
  obj(1, () => put('<< /Type /Catalog /Pages 2 0 R /Lang (ca) /ViewerPreferences << /DisplayDocTitle true >> >>'))
  obj(2, () => put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 3} 0 R`).join(' ')}] >>`))
  obj(3, () => put('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'))
  obj(4, () => put(`<< /Title <${utf16}> /Producer (La teva veu) >>`))
  pages.forEach((p, i) => {
    const n = 5 + i * 3
    const text = p.words
      .map((w) => ({ ...w, hex: winHex(w.text) }))
      .filter((w) => w.hex && w.em)
      // S'estira o s'encongeix perquè ocupi el mateix que la paraula de la imatge.
      .map((w) => `/F1 ${(w.h * 0.72).toFixed(2)} Tf ${((w.w / (w.em * w.h * 0.72)) * 100).toFixed(1)} Tz 1 0 0 1 ${w.x.toFixed(2)} ${(A4.h - w.y - w.h * 0.76).toFixed(2)} Tm <${w.hex}> Tj`)
      .join('\n')
    const content = enc.encode(`q ${A4.w} 0 0 ${A4.h} 0 0 cm /Im Do Q\nBT 3 Tr\n${text}\nET`)
    obj(n, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /XObject << /Im ${n + 1} 0 R >> /Font << /F1 3 0 R >> >> /Contents ${n + 2} 0 R >>`))
    obj(n + 1, () => {
      put(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`)
      put(p.jpeg)
      put('\nendstream')
    })
    obj(n + 2, () => {
      put(`<< /Length ${content.length} >>\nstream\n`)
      put(content)
      put('\nendstream')
    })
  })
  const count = 5 + pages.length * 3
  const xref = size
  put(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`)
  put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  const out = new Uint8Array(size)
  let at = 0
  for (const b of parts) {
    out.set(b, at)
    at += b.length
  }
  return out
}

export async function reportPdf(model: ReportModel, title: string): Promise<{ bytes: Uint8Array; pages: number }> {
  const css = await styles()
  // Els gruixos de lletra de l'informe han d'estar carregats abans de mesurar i paginar.
  await Promise.all([400, 600, 700, 800, 900].map((w) => document.fonts.load(`${w} 12px Nunito`, 'Aàçñ·')))
  const host = document.createElement('div')
  host.className = 'print-root'
  host.setAttribute('aria-hidden', 'true')
  document.body.append(host)
  const root = createRoot(host)
  try {
    flushSync(() => root.render(<ReportPages model={model} />))
    await document.fonts.ready
    for (let i = 0; i < 4; i++) await tick()
    const nodes = [...host.querySelectorAll<HTMLElement>('.page')]
    if (!nodes.length) throw new Error('No s’ha pogut preparar l’informe.')
    const pages: PdfPage[] = []
    for (const p of nodes) pages.push({ jpeg: await pageJpeg(p, css), width: 794 * SCALE, height: 1123 * SCALE, words: wordsOf(p) })
    return { bytes: buildPdf(pages, title), pages: pages.length }
  } finally {
    root.unmount()
    host.remove()
  }
}

export function toBase64(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
