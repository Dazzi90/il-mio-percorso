import { db, DATA_TABLES, type PercorsoDB, type TableName } from './db'
import { num, today } from './dates'
import { CATEGORY_LABEL, SHIFT_LABEL, SLOT_LABEL, type Rec } from './types'
import { shiftHours } from './schedule'

export const BACKUP_VERSION = 1
interface Backup { app: 'il-mio-percorso'; version: number; exportedAt: string; tables: Record<string, Rec[]> }

async function encode(v: unknown): Promise<unknown> {
  if (v instanceof Blob) {
    const b = new Uint8Array(await v.arrayBuffer())
    let s = ''
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
    return { __blob: v.type || 'image/jpeg', data: btoa(s) }
  }
  if (Array.isArray(v)) return Promise.all(v.map(encode))
  if (v && typeof v === 'object') return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await encode(x)])))
  return v
}
function decode(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decode)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (typeof o.__blob === 'string' && typeof o.data === 'string')
      return new Blob([Uint8Array.from(atob(o.data), (c) => c.charCodeAt(0))], { type: o.__blob })
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, decode(x)]))
  }
  return v
}

export async function exportJson(withPhotos = true, d: PercorsoDB = db): Promise<string> {
  const tables: Backup['tables'] = {}
  for (const t of DATA_TABLES) {
    let rows = await d.table(t).toArray()
    if (!withPhotos) rows = t === 'canteenMenus' ? [] : rows.map(({ photo: _p, ...r }) => r)
    tables[t] = (await encode(rows)) as Rec[]
  }
  return JSON.stringify({ app: 'il-mio-percorso', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), tables } satisfies Backup)
}

export function readBackup(text: string): { tables: Partial<Record<TableName, Rec[]>>; exportedAt: string; count: number } {
  let j: Backup
  try { j = JSON.parse(text) } catch { throw new Error('Il file non è leggibile: potrebbe essere incompleto.') }
  if (j?.app !== 'il-mio-percorso' || !j.tables) throw new Error('Questo file non è un backup di Il mio percorso.')
  if (j.version > BACKUP_VERSION) throw new Error('Il backup viene da una versione più recente: aggiorna l’app.')
  const tables: Partial<Record<TableName, Rec[]>> = {}
  let count = 0
  for (const t of DATA_TABLES) {
    const rows = j.tables[t]
    if (rows === undefined) continue
    if (!Array.isArray(rows) || rows.some((r) => !r || typeof r.id !== 'string')) throw new Error(`Backup danneggiato nella sezione "${t}". Nessun dato è stato modificato.`)
    try { tables[t] = decode(rows) as Rec[] } catch { throw new Error('Una foto nel backup è danneggiata. Nessun dato è stato modificato.') }
    count += rows.length
  }
  if (!count) throw new Error('Il backup non contiene dati.')
  return { tables, exportedAt: j.exportedAt, count }
}

/** Tutto o niente: se una scrittura fallisce, la transazione riporta l'archivio com'era. */
export async function restore(b: ReturnType<typeof readBackup>, mode: 'sostituisci' | 'unisci', d: PercorsoDB = db) {
  await d.transaction('rw', d.tables, async () => {
    if (mode === 'sostituisci') await d.deletions.clear()
    for (const t of DATA_TABLES) {
      const table = d.table<Rec, string>(t), rows = b.tables[t] ?? []
      if (mode === 'sostituisci') { await table.clear(); await table.bulkPut(rows); continue }
      const old = await table.bulkGet(rows.map((r) => r.id))
      await table.bulkPut(rows.filter((r, i) => !old[i] || (r.updatedAt ?? 0) > (old[i]!.updatedAt ?? 0)))
    }
  })
}
export async function wipe(d: PercorsoDB = db) {
  await d.transaction('rw', d.tables, () => Promise.all(d.tables.map((t) => t.clear())))
}

const cell = (v: unknown) => {
  const s = v === undefined || v === null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v)
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
/** Punto e virgola, virgola decimale e BOM: si apre bene in Excel e Fogli in italiano. */
export const toCsv = (head: string[], rows: unknown[][]) => '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n'

export const CSV_EXPORTS = {
  peso: 'Peso', attivita: 'Passi e attività', allenamenti: 'Allenamenti', sonno: 'Sonno', acqua: 'Acqua', diario: 'Diario alimentare', mensa: 'Piatti della mensa', turni: 'Turni',
} as const
export type CsvKind = keyof typeof CSV_EXPORTS
export async function exportCsv(kind: CsvKind, d: PercorsoDB = db): Promise<{ csv: string; rows: number }> {
  let head: string[] = [], rows: unknown[][] = []
  switch (kind) {
    case 'peso': head = ['data', 'peso_kg', 'nota']; rows = (await d.weights.orderBy('date').toArray()).map((w) => [w.date, w.kg, w.note]); break
    case 'attivita': head = ['data', 'passi', 'distanza_km', 'calorie_attive', 'minuti', 'origine']
      rows = (await d.activities.orderBy('date').toArray()).map((a) => [a.date, a.steps, a.distanceKm, a.activeKcal, a.minutes, a.source]); break
    case 'allenamenti': head = ['data', 'tipo', 'minuti', 'distanza_km', 'calorie']
      rows = (await d.workouts.orderBy('date').toArray()).map((w) => [w.date, w.type, w.minutes, w.distanceKm, w.kcal]); break
    case 'sonno': head = ['data_risveglio', 'addormentamento', 'risveglio', 'ore', 'qualita_1_5']
      rows = (await d.sleep.orderBy('date').toArray()).map((s) => [s.date, s.bed, s.wake, Math.round(s.hours * 100) / 100, s.quality]); break
    case 'acqua': head = ['data', 'ora', 'ml']; rows = (await d.hydration.orderBy('date').toArray()).map((w) => [w.date, w.time, w.ml]); break
    case 'diario': head = ['data', 'ora', 'pasto', 'alimento', 'quantita', 'unita', 'stato', 'fame_prima', 'sazieta_dopo', 'note']
      rows = (await d.meals.orderBy('date').toArray()).flatMap((m) => (m.items.length ? m.items : [{ name: '', qty: undefined, unit: '', state: '' as const }])
        .map((i) => [m.date, m.time, SLOT_LABEL[m.slot], i.name, i.qty, i.unit, i.state, m.hunger, m.fullness, m.notes])); break
    case 'mensa': head = ['data', 'pasto', 'categoria', 'piatto', 'consumato', 'quantita']
      rows = (await d.canteenDishes.orderBy('date').toArray()).map((x) => [x.date, x.meal, CATEGORY_LABEL[x.category], x.name, x.eaten ? 'sì' : 'no', x.qty]); break
    case 'turni': head = ['data', 'turno', 'inizio', 'fine', 'nota']
      rows = (await d.shifts.orderBy('date').toArray()).map((s) => [s.date, SHIFT_LABEL[s.kind], shiftHours(s)?.start, shiftHours(s)?.end, s.note]); break
  }
  return { csv: toCsv(head, rows), rows: rows.length }
}

export function download(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export const fileName = (what: string, ext: string) => `il-mio-percorso-${what}-${today()}.${ext}`
export const sizeLabel = (n: number) => (n > 1048576 ? `${num(n / 1048576, 1)} MB` : `${num(Math.max(1, n / 1024))} KB`)
