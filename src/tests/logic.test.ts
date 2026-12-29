import { describe, expect, it } from 'vitest'
import { analyzeWeek, weeklyWeightRate, type WeekData } from '../lib/analysis'
import { CATALOG, kcalOf } from '../lib/catalog'
import { addDays, diffDays, hoursBetween, isIsoDate, weekStart } from '../lib/dates'
import { DEFAULT_SETTINGS } from '../lib/db'
import { FOOD, groupsOf, quantity, swaps } from '../lib/foods'
import { estimateEnergy, evaluateGoal, missingForEnergy } from '../lib/goal'
import { linesToDishes } from '../lib/ocr'
import { guessCategory, planWeek, shoppingFrom } from '../lib/plan'
import { dayTypeOf, daySchedule, DEFAULT_TIMES, nextMeal, restBetween } from '../lib/schedule'
import type { CanteenDish, Profile, Shift, ShiftKind } from '../lib/types'

const W = '2026-03-02' // lunedì
const shift = (date: string, kind: ShiftKind, x: Partial<Shift> = {}): Shift => ({ id: date, date, kind, updatedAt: 0, ...x })
const week = (kind: ShiftKind) => Array.from({ length: 7 }, (_, i) => shift(addDays(W, i), kind))
const dish = (name: string, eaten = true, date = W): CanteenDish => ({ id: name, updatedAt: 0, date, meal: 'pranzo', category: guessCategory(name), name, eaten })
const profile: Profile = { id: 'me', updatedAt: 0, sex: 'f', birthYear: 1986, heightCm: 160, activity: 'in piedi', taste: 'salato', specialCare: false, onboarded: true }

describe('date', () => {
  it('attraversa cambio ora legale, mese e anno', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(weekStart('2026-03-08')).toBe(W)
    expect(hoursBetween('20:30', '03:15')).toBe(6.75)
    expect(isIsoDate('2026-02-30')).toBe(false)
  })
})

describe('turni e orari', () => {
  it('turno mattina: rispetta le abitudini', () => {
    const e = daySchedule(shift(W, 'mattina'), DEFAULT_TIMES)
    expect(e.find((x) => x.label === 'Caffè')?.time).toBe('03:30')
    expect(e.find((x) => x.slot === 'colazione')?.time).toBe('06:35')
    expect(e.find((x) => x.slot === 'pranzo')?.time).toBe('11:20')
    expect(e.at(-1)?.label).toBe('A letto')
  })
  it('turno pomeriggio: ordina bene dopo mezzanotte', () => {
    const e = daySchedule(shift(W, 'pomeriggio'), DEFAULT_TIMES)
    expect(e.at(-1)).toMatchObject({ label: 'A letto', time: '00:15' })
    expect(e.map((x) => x.label)).toEqual(expect.arrayContaining(['Inizio turno', 'Fine turno']))
  })
  it('turno personalizzato: sposta gli orari', () => {
    const s = shift(W, 'personalizzato', { start: '06:00', end: '14:00' })
    expect(dayTypeOf(s)).toBe('mattina')
    expect(daySchedule(s, DEFAULT_TIMES).find((x) => x.slot === 'pranzo')?.time).toBe('12:35')
  })
  it('il caffè non nasconde la colazione, la colazione sì', () => {
    const e = daySchedule(shift(W, 'mattina'), DEFAULT_TIMES)
    expect(nextMeal(e, '05:00', [{ slot: 'colazione', time: '03:30' }])?.slot).toBe('colazione')
    expect(nextMeal(e, '06:50', [{ slot: 'colazione', time: '06:40' }])?.slot).toBe('spuntino')
    expect(nextMeal(e, '22:00', [])).toBeUndefined()
  })
  it('segnala lo stacco breve pomeriggio → mattina', () => {
    expect(restBetween(shift(W, 'pomeriggio'), shift(addDays(W, 1), 'mattina'))).toBe(5.5)
    expect(restBetween(shift(W, 'pomeriggio'), shift(addDays(W, 1), 'riposo'))).toBeUndefined()
  })
})

describe('obiettivo', () => {
  const base = { current: 70, target: 65, today: W, heightCm: 160 }
  it('accetta un ritmo graduale e stima un intervallo', () => {
    const e = evaluateGoal({ ...base, targetDate: addDays(W, 98) })
    expect(e).toMatchObject({ status: 'ok', diff: 5, weeks: 14 })
    expect(e.estimate![0]).toBeLessThan(e.estimate![1])
  })
  it('propone una data più lontana se il ritmo è eccessivo', () => {
    const e = evaluateGoal({ ...base, targetDate: addDays(W, 28) })
    expect(e.status).toBe('veloce')
    expect(diffDays(W, e.alternative!.date!) / 7).toBeGreaterThanOrEqual(5 / 0.5)
  })
  it('non accetta un peso sotto la soglia di normopeso', () => {
    expect(evaluateGoal({ ...base, target: 45 })).toMatchObject({ status: 'sottopeso', alternative: { weight: 47.5 } })
  })
  it('gestisce data passata, obiettivo raggiunto, cautela', () => {
    expect(evaluateGoal({ ...base, targetDate: W }).status).toBe('data')
    expect(evaluateGoal({ ...base, target: 70 }).status).toBe('raggiunto')
    expect(evaluateGoal({ ...base, specialCare: true }).status).toBe('cautela')
  })
  it('nessuna stima energetica se mancano dati o serve cautela', () => {
    expect(missingForEnergy({ ...profile, sex: undefined })).toEqual(['sesso'])
    expect(estimateEnergy({ ...profile, sex: undefined }, 70, 'dimagrimento', 2026)).toBeUndefined()
    expect(estimateEnergy({ ...profile, specialCare: true }, 70, 'dimagrimento', 2026)).toBeUndefined()
  })
  it('deficit moderato, solo nella fase di dimagrimento, mai sotto il metabolismo basale', () => {
    const e = estimateEnergy(profile, 70, 'dimagrimento', 2026)!
    expect(e.deficit).toBeGreaterThan(200); expect(e.deficit).toBeLessThanOrEqual(450)
    expect(estimateEnergy(profile, 70, 'preparazione', 2026)!.deficit).toBe(0)
    expect(estimateEnergy({ ...profile, activity: 'seduto' }, 48, 'dimagrimento', 2026)!.target).toBeGreaterThanOrEqual(1100)
  })
})

describe('menu e porzioni', () => {
  const plan = (kind: ShiftKind, x: Partial<Parameters<typeof planWeek>[0]> = {}) =>
    planWeek({ start: W, shifts: week(kind), dishes: [], overrides: [], settings: DEFAULT_SETTINGS, taste: 'salato', ...x })

  it('catalogo coerente: ingredienti esistenti, preparazione, copertura di ogni pasto', () => {
    for (const o of CATALOG) { expect(o.prep).toBeTruthy(); for (const [id] of o.ings) expect(FOOD[id], `${o.id}/${id}`).toBeDefined() }
    for (const k of ['mattina', 'pomeriggio', 'riposo'] as const) for (const d of plan(k)) for (const m of d.meals)
      expect(m.alternatives.length, `${k} ${m.slot}`).toBeGreaterThanOrEqual(1)
  })
  it('distingue crudo e cotto e propone scambi equivalenti', () => {
    expect(quantity(FOOD.pasta, 80)).toBe('80 g a crudo (circa 175 g da cotto)')
    expect(quantity(FOOD.uova, 110)).toBe('2 uova')
    expect(swaps('pasta', 80).find((s) => s.food.id === 'patate')?.g).toBe(200)
  })
  it('turni diversi, menu diversi', () => {
    expect(plan('mattina')[0].meals.find((m) => m.slot === 'pranzo')?.source).toBe('mensa')
    const pm = plan('pomeriggio')
    expect(pm[0].meals.find((m) => m.slot === 'pranzo')?.source).toBe('casa')
    expect(pm.every((d) => d.meals.find((m) => m.slot === 'cena')?.option?.portable)).toBe(true)
  })
  it('la settimana non ripete la stessa cena in giorni consecutivi', () => {
    const c = plan('mattina').map((d) => d.meals.find((m) => m.slot === 'cena')!.option!.id)
    expect(new Set(c).size).toBeGreaterThanOrEqual(6)
    c.forEach((id, i) => i && expect(id).not.toBe(c[i - 1]))
  })
  it('la cena segue i piatti mangiati, non quelli solo esposti', () => {
    for (const offset of [0, 1, 2, 3, 4]) {
      const settings = { ...DEFAULT_SETTINGS, seedOffset: offset }
      const meat = plan('mattina', { settings, dishes: [dish('Risotto alla milanese'), dish('Pollo arrosto')] })[0].meals.find((m) => m.slot === 'cena')!
      expect(meat.option!.ings.some(([id]) => id === 'pollo' || id === 'riso')).toBe(false)
      expect(meat.why).toContain('carne')
      const only = plan('mattina', { settings, dishes: [dish('Pollo arrosto', false)] })[0].meals.find((m) => m.slot === 'cena')!
      expect(only.why).toBeUndefined()
    }
  })
  it('esclude gli alimenti non graditi e rispetta le modifiche', () => {
    const p = plan('riposo', { settings: { ...DEFAULT_SETTINGS, excludedFoods: ['funghi', 'merluzzo', 'riso'] } })
    expect(p.flatMap((d) => d.meals.flatMap((m) => m.ings.map(([id]) => id)))).not.toContain('riso')
    const o = plan('riposo', { overrides: [{ id: 'x', updatedAt: 0, date: W, slot: 'pranzo', optionId: 'p-riso-pollo', grams: { riso: 95 } }] })
    const m = o[0].meals.find((x) => x.slot === 'pranzo')!
    expect(m.option!.id).toBe('p-riso-pollo'); expect(m.ings.find(([id]) => id === 'riso')![1]).toBe(95)
  })
  it('le porzioni seguono la stima, entro limiti stretti', () => {
    const day = (t?: number) => plan('riposo', { target: t })[0].meals.filter((m) => m.slot !== 'serale').reduce((s, m) => s + kcalOf(m.ings), 0)
    expect(day(2300)).toBeGreaterThan(day(1700))
    expect(day(600)).toBeGreaterThan(1200) // una stima assurda non produce un piano da fame
    for (const k of ['mattina', 'pomeriggio', 'riposo'] as const) for (const d of plan(k, { target: 1750 })) {
      const tot = d.meals.filter((m) => m.slot !== 'serale').reduce((s, m) => s + (m.source === 'mensa' ? 700 : kcalOf(m.ings)), 0)
      expect(tot, `${k} ${d.date}`).toBeGreaterThan(1450); expect(tot, `${k} ${d.date}`).toBeLessThan(2050)
    }
  })
  it('lista della spesa: somma le quantità ed esclude la mensa', () => {
    const p = plan('mattina'), rows = shoppingFrom(p)
    expect(rows.find((r) => r.foodId === 'yogurt')!.g).toBeGreaterThanOrEqual(125 * 7)
    expect(shoppingFrom(p, addDays(W, 6)).length).toBeLessThan(rows.length)
  })
})

describe('riconoscimento piatti', () => {
  it('gruppi e categorie', () => {
    expect(groupsOf('Fagiolini al vapore')).toEqual(['verdura'])
    expect(groupsOf('Pasta e fagioli')).toEqual(expect.arrayContaining(['cereali', 'legumi']))
    expect(groupsOf('Penne al pomodoro')).toEqual(['cereali'])
    expect(groupsOf('Pasta con zucchine e pomodorini')).toEqual(['cereali', 'verdura'])
    expect(groupsOf('Purè')).toEqual(['patate'])
    expect(groupsOf('Frutta secca')).toEqual(['frutta secca'])
    expect(groupsOf('Piatto del giorno')).toEqual([])
    expect(['Penne al ragù', 'Merluzzo al forno', 'Insalata mista', 'Zuppa di farro', 'Crostata', 'Insalata di riso', 'Patate al forno'].map(guessCategory))
      .toEqual(['primo', 'secondo', 'contorno', 'zuppa', 'dessert', 'primo', 'contorno'])
  })
  it('usa giorni e intestazioni come contesto', () => {
    const r = linesToDishes('LUNEDÌ 2 MARZO\nPrimi\nPASTA AL POMODORO\nSecondi: Arrosto di tacchino\n---\nMartedì\nRisotto ai funghi')
    expect(r.filter((x) => x.known).map((x) => [x.text, x.day, x.category])).toEqual([
      ['Pasta al pomodoro', 0, 'primo'], ['Arrosto di tacchino', 0, 'secondo'], ['Risotto ai funghi', 1, 'primo'],
    ])
  })
})

describe('analisi settimanale', () => {
  const empty: WeekData = { start: W, until: addDays(W, 6), meals: [], dishes: [], activities: [], workouts: [], sleep: [], water: [], weights: [], settings: DEFAULT_SETTINGS, losing: true }
  it('senza dati non afferma nulla', () => {
    const a = analyzeWeek(empty)
    expect([...a.good, ...a.improve, ...a.tips, ...a.menu]).toEqual([])
    expect(a.coverage.every((c) => !c.enough)).toBe(true)
  })
  it('un solo giorno non basta', () => {
    const a = analyzeWeek({ ...empty, activities: [{ id: W, date: W, steps: 100, source: 'manuale', updatedAt: 0 }] })
    expect(a.improve).toEqual([])
  })
  it('propone più porzioni con sazietà bassa ripetuta', () => {
    const meals = Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, updatedAt: 0, date: addDays(W, i), slot: 'pranzo' as const, time: '12:00', items: [{ name: 'Pasta', unit: 'g', qty: 80 }], fullness: 2 }))
    expect(analyzeWeek({ ...empty, meals }).menu.map((m) => m.action)).toContain('porzioni+')
  })
  it('la tendenza del peso richiede più settimane', () => {
    const w = (d: number, kg: number) => ({ id: `${d}`, updatedAt: 0, date: addDays(W, d), kg })
    expect(weeklyWeightRate([w(0, 70), w(6, 71)], addDays(W, 6))).toBeUndefined()
    expect(weeklyWeightRate([w(-14, 70), w(-7, 69.6), w(0, 69.2)], W)).toBeCloseTo(-0.4)
  })
})
