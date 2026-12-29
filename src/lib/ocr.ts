import { guessCategory } from './plan'
import { cap } from './dates'
import { groupsOf } from './foods'
import type { DishCategory } from './types'

/**
 * Lettura del testo con Tesseract.js, eseguita interamente sul telefono: la foto non viene inviata a nessuno.
 * Restituisce ciò che ha letto, errori compresi; è l'utente a correggere e confermare.
 */
export async function readPhoto(photo: Blob, onProgress: (p: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  const base = new URL('tesseract/', document.baseURI).href
  const w = await createWorker('ita', 1, {
    workerPath: `${base}worker.min.js`, corePath: base.replace(/\/$/, ''), langPath: base.replace(/\/$/, ''), workerBlobURL: false,
    logger: (m) => { if (m.status === 'recognizing text') onProgress(m.progress) },
  })
  try { return (await w.recognize(photo)).data.text } finally { await w.terminate() }
}

export interface ReadLine { text: string; day?: number; category: DishCategory; known: boolean }
const DAYS = [/^luned/i, /^marted/i, /^mercoled/i, /^gioved/i, /^venerd/i, /^sabat/i, /^domenic/i]
const HEADS: [DishCategory, RegExp][] = [
  ['primo', /^prim[io]( piatt[io])?$/i], ['secondo', /^second[io]( piatt[io])?$/i], ['contorno', /^contorn[io]$/i],
  ['zuppa', /^(zupp[ae]|minestr[ae])$/i], ['dessert', /^(dessert|dolc[ei]|frutta e dolc[ei])$/i],
]
/** Divide il testo in righe-piatto, usando come contesto le intestazioni di giorno e categoria. */
export function linesToDishes(text: string): ReadLine[] {
  const out: ReadLine[] = []
  let day: number | undefined, category: DishCategory | undefined
  for (const rawLine of text.split(/\r?\n/)) {
    let t = rawLine.replace(/[|_*•·~=<>{}[\]\\]+/g, ' ').replace(/\s+/g, ' ').replace(/^[^\p{L}\d]+|[^\p{L}\d)]+$/gu, '').trim()
    const d = DAYS.findIndex((re) => re.test(t))
    if (d >= 0) { day = d; category = undefined; t = t.replace(/^\p{L}+[\s:\-–]*(\d{1,2}([/.-]\d{1,2}([/.-]\d{2,4})?)?)?[\s:\-–]*/u, '') }
    const [h, rest] = t.includes(':') ? [t.slice(0, t.indexOf(':')).trim(), t.slice(t.indexOf(':') + 1).trim()] : [t, '']
    const head = HEADS.find(([, re]) => re.test(h))
    if (head) { category = head[0]; t = rest }
    if ((t.match(/\p{L}/gu)?.length ?? 0) < 4) continue
    out.push({ text: cap(t === t.toUpperCase() ? t.toLowerCase() : t), day, category: category ?? guessCategory(t), known: groupsOf(t).length > 0 })
  }
  return out
}
