// Le date sono sempre stringhe locali AAAA-MM-GG: niente fusi orari, niente giorni che slittano.
export const pad = (n: number) => String(n).padStart(2, '0')
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const fromIso = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const today = () => iso(new Date())
export const nowTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const addDays = (s: string, n: number) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d) }
export const diffDays = (a: string, b: string) => Math.round((fromIso(b).getTime() - fromIso(a).getTime()) / 864e5)
export const weekStart = (s: string) => addDays(s, -((fromIso(s).getDay() + 6) % 7))
export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i))
export const isIsoDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(fromIso(s)) === s

export const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const toTime = (min: number) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}` }
/** Durata in ore tra due orari, anche a cavallo della mezzanotte. */
export const hoursBetween = (a: string, b: string) => (((toMin(b) - toMin(a)) + 1440) % 1440) / 60

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('it-IT', o)
const fLong = f({ weekday: 'long', day: 'numeric', month: 'long' })
const fShort = f({ day: 'numeric', month: 'short' })
const fWd = f({ weekday: 'short' })
const fWdLong = f({ weekday: 'long' })
const fMonth = f({ month: 'long', year: 'numeric' })
const fFull = f({ day: 'numeric', month: 'long', year: 'numeric' })
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const longDate = (s: string) => cap(fLong.format(fromIso(s)))
export const shortDate = (s: string) => fShort.format(fromIso(s))
export const fullDate = (s: string) => fFull.format(fromIso(s))
export const weekday = (s: string) => cap(fWd.format(fromIso(s)))
export const weekdayLong = (s: string) => cap(fWdLong.format(fromIso(s)))
export const monthName = (s: string) => cap(fMonth.format(fromIso(s)))
export const weekLabel = (start: string) => `${shortDate(start)} – ${shortDate(addDays(start, 6))}`

export const num = (n: number, dec = 0) =>
  new Intl.NumberFormat('it-IT', { maximumFractionDigits: dec, minimumFractionDigits: 0, useGrouping: 'always' as never }).format(n)
export const hm = (h: number) => { const t = Math.round(h * 60); return `${Math.floor(t / 60)}h${t % 60 ? pad(t % 60) : ''}` }
