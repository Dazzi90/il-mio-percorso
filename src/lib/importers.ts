import { iso, isIsoDate, nowTime, pad } from './dates'
import type { ActivityDay, Sleep, Workout } from './types'

export type DayRow = Pick<ActivityDay, 'date' | 'steps' | 'distanceKm' | 'activeKcal' | 'minutes'>
export interface Parsed {
  days: DayRow[]
  workouts: Omit<Workout, 'updatedAt'>[]
  sleep: Omit<Sleep, 'updatedAt'>[]
  duplicates: number // righe ripetute dentro lo stesso file
  warnings: string[]
}

/** Accetta 8.432 / 8,432 / 8432 come 8432. */
export function parseCount(s: string): number | undefined {
  const t = s.trim().replace(/\s/g, '')
  if (!t) return
  const n = /^\d{1,3}([.,']\d{3})+$/.test(t) ? Number(t.replace(/[.,']/g, '')) : Number(t.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined
}
export function parseDecimal(s: string): number | undefined {
  let t = s.trim().replace(/\s/g, '')
  if (!t) return
  if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  else t = t.replace(',', '.')
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

export function parseDate(v: unknown): { date: string; time: boolean } | undefined {
  if (typeof v === 'number' || (typeof v === 'string' && /^\d+(\.0)?$/.test(v.trim()))) {
    const s = String(v).trim().replace(/\.0$/, '')
    if (s.length === 8) { const d = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`; return isIsoDate(d) ? { date: d, time: false } : undefined }
    if (s.length === 13) return { date: iso(new Date(Number(s))), time: true }
    if (s.length === 10) return { date: iso(new Date(Number(s) * 1000)), time: true }
    return
  }
  if (typeof v !== 'string') return
  const t = v.trim(), time = /\d[T ]+\d{1,2}[:.]\d{2}/.test(t)
  if (/T.*(Z|[+-]\d{2}:?\d{2})$/.test(t)) { const d = new Date(t); return Number.isNaN(+d) ? undefined : { date: iso(d), time: true } }
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (m) { const d = `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`; return isIsoDate(d) ? { date: d, time } : undefined }
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/) // formato italiano: giorno prima del mese
  if (m) { const d = `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`; return isIsoDate(d) ? { date: d, time } : undefined }
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '')
  const first = src.slice(0, src.search(/\r?\n|$/)).replace(/"[^"]*"/g, '')
  const sep = [';', '\t', ','].map((c) => ({ c, n: first.split(c).length })).sort((a, b) => b.n - a.n)[0].c
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

type Field = 'date' | 'steps' | 'distance' | 'kcal' | 'minutes'
const HEAD: [Field, RegExp][] = [
  ['date', /^(data|date|giorno|day|recordday|record ?day|start ?time|datetime|timestamp|ora inizio)\b/i],
  ['steps', /(pass[io]|steps?|step ?count)/i],
  ['distance', /(distan)/i],
  ['kcal', /(calori|kcal|energ)/i],
  ['minutes', /(minut|durat|duration|active ?time)/i],
]
const field = (h: string) => HEAD.find(([, re]) => re.test(h.trim()))?.[0]
const toKm = (n: number, head: string) =>
  /km|chilometr/i.test(head) ? n : /\(m\)|\bmet(ers|res|ri)\b|_m\b/i.test(head) || n > 200 ? n / 1000 : n
const r2 = (n: number) => Math.round(n * 100) / 100

/** Statistica giornaliera di Huawei: distanza in metri, calorie in "cal". */
const huaweiDay = (date: string, j: Record<string, unknown>): DayRow => {
  const n = (k: string) => (typeof j[k] === 'number' && (j[k] as number) >= 0 ? (j[k] as number) : undefined)
  const dist = n('distance'), cal = n('calorie'), dur = n('duration')
  return { date, steps: n('steps'), distanceKm: dist === undefined ? undefined : r2(dist / 1000), activeKcal: cal === undefined ? undefined : Math.round(cal / 1000), minutes: dur }
}

function collapse(rows: { row: DayRow; time: boolean }[]): { days: DayRow[]; duplicates: number; conflicts: number } {
  const by = new Map<string, DayRow>(), seen = new Set<string>()
  let duplicates = 0, conflicts = 0
  for (const { row, time } of rows) {
    const key = JSON.stringify([row, time])
    const cur = by.get(row.date)
    if (!time && seen.has(key)) { duplicates++; continue }
    seen.add(key)
    if (!cur) { by.set(row.date, { ...row }); continue }
    if (time) for (const k of ['steps', 'distanceKm', 'activeKcal', 'minutes'] as const) {
      if (row[k] !== undefined) cur[k] = r2((cur[k] ?? 0) + row[k]!)
    } else { conflicts++; if ((row.steps ?? 0) > (cur.steps ?? 0)) by.set(row.date, { ...row }) }
  }
  return { days: [...by.values()].sort((a, b) => a.date.localeCompare(b.date)), duplicates, conflicts }
}

const empty = (): Parsed => ({ days: [], workouts: [], sleep: [], duplicates: 0, warnings: [] })
const hasData = (r: DayRow) => [r.steps, r.distanceKm, r.activeKcal, r.minutes].some((x) => x !== undefined)

export function importCsv(text: string): Parsed {
  const out = empty(), rows = parseCsv(text)
  if (rows.length < 2) throw new Error('Il file è vuoto o ha una sola riga.')
  const raw: { row: DayRow; time: boolean; key: string }[] = []
  let bad = 0

  // Foglio "user sport daily statistics" dell'export Huawei: i valori sono JSON dentro una cella.
  const jsonCol = rows[1].findIndex((c) => /^\s*\{.*"steps"/s.test(c))
  if (jsonCol >= 0) {
    for (const r of rows) {
      if (!/^\s*\{/.test(r[jsonCol] ?? '')) continue
      const d = parseDate(r.find((c, i) => i !== jsonCol && parseDate(c)))
      try { if (d) raw.push({ row: huaweiDay(d.date, JSON.parse(r[jsonCol])), time: false, key: '' }); else bad++ } catch { bad++ }
    }
  } else {
    const heads = rows[0].map(field)
    const col = (f: Field) => heads.indexOf(f)
    if (col('date') < 0) throw new Error('Non trovo una colonna con la data. La prima riga deve contenere i nomi delle colonne, per esempio: data;passi;distanza_km;calorie;minuti')
    if ((['steps', 'distance', 'kcal', 'minutes'] as Field[]).every((f) => col(f) < 0)) throw new Error('Non trovo nessuna colonna utile (passi, distanza, calorie, minuti).')
    for (const r of rows.slice(1)) {
      const d = parseDate(r[col('date')])
      if (!d) { bad++; continue }
      const at = (f: Field) => (col(f) < 0 ? '' : r[col(f)] ?? '')
      const dist = parseDecimal(at('distance'))
      const row: DayRow = {
        date: d.date, steps: parseCount(at('steps')), distanceKm: dist === undefined ? undefined : r2(toKm(dist, rows[0][col('distance')])),
        activeKcal: parseCount(at('kcal')), minutes: parseCount(at('minutes')),
      }
      if (hasData(row)) raw.push({ row, time: d.time, key: r.join('|') }); else bad++
    }
    // Righe con orario identiche in tutto: sono copie, non misure da sommare.
    const seen = new Set<string>()
    for (let i = raw.length - 1; i >= 0; i--) if (raw[i].time) { if (seen.has(raw[i].key)) { raw.splice(i, 1); out.duplicates++ } else seen.add(raw[i].key) }
  }
  const c = collapse(raw)
  out.days = c.days; out.duplicates += c.duplicates
  if (bad) out.warnings.push(`${bad} ${bad === 1 ? 'riga ignorata' : 'righe ignorate'}: data o valori non leggibili.`)
  if (c.conflicts) out.warnings.push(`${c.conflicts} ${c.conflicts === 1 ? 'data ripetuta' : 'date ripetute'} con valori diversi: tenuto il valore di passi più alto.`)
  if (!out.days.length) throw new Error('Nessun dato leggibile in questo file.')
  return out
}

const SPORT: Record<number, string> = {
  2: 'Trekking', 3: 'Bici', 4: 'Corsa', 5: 'Camminata', 101: 'Corsa indoor', 102: 'Nuoto', 103: 'Cyclette', 104: 'Nuoto in acque libere',
  111: 'Ellittica', 117: 'Altro', 118: 'Trail', 145: 'CrossFit', 262: 'Nuoto', 282: 'Escursione',
}
const obj = (v: unknown): Record<string, any> => {
  if (typeof v === 'string') { try { return JSON.parse(v) } catch { return {} } }
  return v && typeof v === 'object' ? (v as Record<string, any>) : {}
}
/** Orario locale del dato, usando il fuso scritto da Huawei e non quello del telefono. */
const local = (ms: number, tz: unknown): Date => {
  const m = String(tz ?? '').match(/([+-])(\d{2}):?(\d{2})/)
  if (!m) return new Date(ms)
  const off = (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3])
  const u = new Date(ms + off * 6e4)
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes())
}

export function importJson(text: string): Parsed {
  let j: unknown
  try { j = JSON.parse(text) } catch { throw new Error('Il file non è un JSON valido.') }
  if (obj(j).app === 'il-mio-percorso') throw new Error('Questo è un backup dell’app: usa Dati e backup → Ripristina.')
  const out = empty(), raw: { row: DayRow; time: boolean }[] = []
  const list = Array.isArray(j) ? j : Object.values(obj(j)).filter(Array.isArray).flat()
  let bad = 0
  for (const it of list) {
    const r = obj(it), s = obj(r.summaryData)
    if (r.type === 700013 || s.fallAsleepTime) { // sonno, "sample sequence data"
      const a = s.fallAsleepTime, b = s.wakeupTime
      if (typeof a !== 'number' || typeof b !== 'number' || b <= a) { bad++; continue }
      const bed = local(a * 1000, r.timeZone), wake = local(b * 1000, r.timeZone)
      out.sleep.push({ id: iso(wake), date: iso(wake), bed: nowTime(bed), wake: nowTime(wake), hours: r2((b - a) / 3600) })
    } else if (r.startTime && Object.keys(s).length && ('totalDistance' in s || 'totalTime' in s)) { // allenamenti, "motion path detail data"
      const st = local(Number(r.startTime), r.timeZone)
      if (Number.isNaN(+st)) { bad++; continue }
      out.workouts.push({
        id: `huawei-${r.recordId ?? r.startTime}`, date: iso(st), type: SPORT[s.sportType ?? r.sportType] ?? 'Altro', source: 'json',
        minutes: s.totalTime ? Math.round(s.totalTime / 6e4) : undefined,
        distanceKm: s.totalDistance ? r2(s.totalDistance / 1000) : undefined,
        kcal: s.totalCalories ? Math.round(s.totalCalories / 1000) : undefined,
      })
    } else {
      const key = (f: Field) => Object.keys(r).find((k) => field(k) === f)
      const dk = key('date'), d = dk ? parseDate(r[dk]) : undefined
      if (!d) { bad++; continue }
      const val = (f: Field) => { const k = key(f); return k && r[k] != null ? String(r[k]) : '' }
      const dist = parseDecimal(val('distance'))
      const row: DayRow = {
        date: d.date, steps: parseCount(val('steps')), distanceKm: dist === undefined ? undefined : r2(toKm(dist, key('distance')!)),
        activeKcal: parseCount(val('kcal')), minutes: parseCount(val('minutes')),
      }
      if (hasData(row)) raw.push({ row, time: d.time }); else bad++
    }
  }
  const c = collapse(raw)
  out.days = c.days; out.duplicates = c.duplicates
  // Più sonni nello stesso giorno (pisolini): si tiene il più lungo.
  const nights = new Map<string, Parsed['sleep'][number]>()
  for (const s of out.sleep) if ((nights.get(s.date)?.hours ?? 0) < s.hours) nights.set(s.date, s)
  if (nights.size < out.sleep.length) out.warnings.push('Più periodi di sonno nello stesso giorno: tenuto il più lungo.')
  out.sleep = [...nights.values()]
  const uniq = new Map(out.workouts.map((w) => [w.id, w]))
  out.duplicates += out.workouts.length - uniq.size
  out.workouts = [...uniq.values()]
  if (bad) out.warnings.push(`${bad} elementi ignorati: formato non riconosciuto.`)
  if (c.conflicts) out.warnings.push(`${c.conflicts} date ripetute con valori diversi: tenuto il valore di passi più alto.`)
  if (!out.days.length && !out.workouts.length && !out.sleep.length) throw new Error('Nessun dato di passi, allenamenti o sonno riconosciuto in questo file.')
  return out
}

export type RowStatus = 'nuovo' | 'identico' | 'diverso'
export function compareDay(n: DayRow, old?: ActivityDay): RowStatus {
  if (!old) return 'nuovo'
  return (['steps', 'distanceKm', 'activeKcal', 'minutes'] as const).every((k) => n[k] === undefined || n[k] === old[k]) ? 'identico' : 'diverso'
}
