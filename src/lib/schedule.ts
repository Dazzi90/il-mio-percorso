import { toMin, toTime } from './dates'
import { SLOT_LABEL, SLOTS, type DayTimes, type DayType, type Meal, type Shift, type Slot } from './types'

export const SHIFT_HOURS = {
  mattina: { start: '04:45', end: '13:45' },
  pomeriggio: { start: '14:15', end: '23:15' },
} as const

export const DEFAULT_TIMES: Record<DayType, DayTimes> = {
  mattina: {
    wake: '03:15', coffee: '03:30', sleep: '20:30',
    meals: { colazione: '06:35', spuntino: '09:00', pranzo: '11:20', merenda: '15:30', cena: '18:30', serale: '20:00' },
  },
  pomeriggio: {
    wake: '08:30', sleep: '00:15',
    meals: { colazione: '08:45', spuntino: '10:45', pranzo: '12:45', merenda: '16:45', cena: '19:30', serale: '23:30' },
  },
  riposo: {
    wake: '08:00', sleep: '22:30',
    meals: { colazione: '08:30', spuntino: '10:45', pranzo: '13:00', merenda: '16:30', cena: '19:30', serale: '21:30' },
  },
}

export const shiftHours = (s?: Shift): { start: string; end: string } | undefined => {
  if (!s) return
  if (s.kind === 'mattina' || s.kind === 'pomeriggio') return SHIFT_HOURS[s.kind]
  if (s.kind === 'personalizzato' && s.start && s.end) return { start: s.start, end: s.end }
}

/** Un turno personalizzato segue lo schema più simile, salvo scelta esplicita. */
export const dayTypeOf = (s?: Shift): DayType => {
  if (!s || s.kind === 'riposo' || s.kind === 'ferie') return 'riposo'
  if (s.kind !== 'personalizzato') return s.kind
  if (s.dayType) return s.dayType
  return s.start && toMin(s.start) < 11 * 60 ? 'mattina' : 'pomeriggio'
}

export interface DayEvent { time: string; label: string; slot?: Slot; optional?: boolean; kind: 'pasto' | 'evento' | 'lavoro' }

/** Minuti trascorsi dalla sveglia: ordina bene anche i giorni che finiscono dopo mezzanotte. */
const sinceWake = (time: string, wake: string) => (toMin(time) - toMin(wake) + 1440) % 1440

export function daySchedule(shift: Shift | undefined, times: Record<DayType, DayTimes>): DayEvent[] {
  const type = dayTypeOf(shift)
  const t = times[type]
  const work = shiftHours(shift)
  const delta = shift?.kind === 'personalizzato' && work && type !== 'riposo'
    ? toMin(work.start) - toMin(SHIFT_HOURS[type].start) : 0
  const mv = (x: string) => toTime(toMin(x) + delta)
  const ev: DayEvent[] = [{ time: mv(t.wake), label: 'Sveglia', kind: 'evento' }]
  if (t.coffee) ev.push({ time: mv(t.coffee), label: 'Caffè', kind: 'evento' })
  if (work) {
    ev.push({ time: work.start, label: 'Inizio turno', kind: 'lavoro' })
    ev.push({ time: work.end, label: 'Fine turno', kind: 'lavoro' })
  }
  for (const slot of SLOTS) ev.push({
    time: mv(t.meals[slot]), label: SLOT_LABEL[slot], slot, kind: 'pasto', optional: slot === 'serale' || slot === 'spuntino',
  })
  ev.push({ time: mv(t.sleep), label: 'A letto', kind: 'evento' })
  const wake = mv(t.wake)
  return ev.sort((a, b) => sinceWake(a.time, wake) - sinceWake(b.time, wake))
}

const isLogged = (e: DayEvent, meals: Pick<Meal, 'slot' | 'time'>[]) =>
  // Il caffè delle 03:30 non deve far sparire lo yogurt delle 06:35.
  meals.some((m) => m.slot === e.slot && toMin(m.time) >= toMin(e.time) - 120)

/** Prossimo pasto ancora da fare; un pasto resta "prossimo" per 45 minuti dopo l'orario suggerito. */
export function nextMeal(events: DayEvent[], now: string, meals: Pick<Meal, 'slot' | 'time'>[]): DayEvent | undefined {
  const wake = events[0]?.time ?? '00:00'
  const wakeMin = toMin(wake)
  return events.find((e) => {
    if (!e.slot || e.slot === 'serale' || isLogged(e, meals)) return false
    let m = toMin(e.time)
    if (m < wakeMin) m += 1440
    return m + 45 >= toMin(now)
  })
}

/** Ore di stacco tra la fine di un turno e l'inizio di quello del giorno dopo. */
export function restBetween(a?: Shift, b?: Shift): number | undefined {
  const x = shiftHours(a), y = shiftHours(b)
  if (!x || !y) return
  const overnight = toMin(x.end) <= toMin(x.start)
  const gap = overnight ? toMin(y.start) - toMin(x.end) : 1440 - toMin(x.end) + toMin(y.start)
  return gap / 60
}
