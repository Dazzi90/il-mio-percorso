import { CATALOG, OPTION, kcalOf, optionGroups, optionProtein, type MealOption } from './catalog'
import { weekDays } from './dates'
import { FOOD, PROTEIN, groupsOf, roundQty, type Group } from './foods'
import { dayTypeOf } from './schedule'
import { SLOTS, type CanteenDish, type DayType, type DishCategory, type PlanOverride, type Profile, type Settings, type Shift, type Slot } from './types'

export interface PlannedMeal {
  slot: Slot
  source: 'casa' | 'mensa'
  option?: MealOption
  ings: [string, number][]
  alternatives: MealOption[]
  optional: boolean
  why?: string
}
export interface DayPlan { date: string; dayType: DayType; shift?: Shift; meals: PlannedMeal[] }

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000 }

/** Gruppi che variano con fabbisogno e fame. Verdura, frutta e condimenti restano fissi. */
const SCALABLE: Group[] = ['cereali', 'patate', 'carne', 'pesce', 'legumi']
const CANTEEN_KCAL = 700

export function scaleIngs(ings: [string, number][], factor: number): [string, number][] {
  return ings.map(([id, g]) => SCALABLE.includes(FOOD[id].group) && factor !== 1 ? [id, roundQty(FOOD[id], g * factor)] : [id, g])
}

/** Quanto spostare le porzioni perché la giornata si avvicini alla stima. Limiti stretti: mai tagli drastici. */
export function portionFactor(meals: { ings: [string, number][]; canteen: boolean }[], target: number | undefined, level: number): number {
  const taste = 1 + level * 0.1
  if (!target) return taste
  let fixed = 0, scalable = 0
  for (const m of meals) {
    if (m.canteen) { fixed += CANTEEN_KCAL; continue }
    const s = kcalOf(m.ings.filter(([id]) => SCALABLE.includes(FOOD[id].group)))
    scalable += s
    fixed += kcalOf(m.ings) - s
  }
  if (!scalable) return taste
  return Math.max(0.85, Math.min(1.4, (target - fixed) / scalable)) * taste
}

export const usable = (x: MealOption, excluded: string[]) => !x.ings.some(([id]) => excluded.includes(id))

interface Ctx { date: string; dayType: DayType; used: Map<string, number>; yesterday: Set<string>; lunch?: { groups: Group[]; names: string }; settings: Settings; taste?: Profile['taste'] }

function score(x: MealOption, slot: Slot, c: Ctx): number {
  let s = hash(`${c.date}${slot}${x.id}${c.settings.seedOffset}`) * 2
  s -= (c.used.get(x.id) ?? 0) * 3
  if (c.yesterday.has(x.id)) s -= 4
  if (x.sweet && c.taste === 'salato') s -= 5
  // L'abitudine del mattino resta la prima proposta, senza penalità per la ripetizione.
  if (x.id === 'yog-secca') s = 10
  if (slot === 'cena' && c.lunch) {
    const g = optionGroups(x), p = optionProtein(x), lp = c.lunch.groups.filter((k) => PROTEIN.includes(k))
    if (lp.length === 0) s += p.length ? 4 : 0
    else s -= p.filter((k) => lp.includes(k)).length * 4
    if (!c.lunch.groups.includes('verdura') && g.includes('verdura')) s += 3
    if (/ris[oi]\b|risott/i.test(c.lunch.names) && x.ings.some(([id]) => id === 'riso')) s -= 4
    if (/past|spaghett|penne|lasagn|gnocch/i.test(c.lunch.names) && x.ings.some(([id]) => id === 'pasta' || id === 'pastina')) s -= 3
  }
  return s
}

const LIST = new Intl.ListFormat('it', { type: 'conjunction' })
function whyDinner(lunch: Group[], x: MealOption): string {
  const lp = lunch.filter((k) => PROTEIN.includes(k)), p = optionProtein(x)
  if (!lunch.length) return 'Proposta indipendente dal pranzo: non ho riconosciuto gli ingredienti dei piatti.'
  const bits: string[] = []
  if (!lp.length && p.length) bits.push(`qui trovi una fonte proteica (${LIST.format(p)})`)
  else if (lp.length && !p.some((k) => lp.includes(k))) bits.push(p.length ? `qui la fonte proteica cambia (${LIST.format(p)})` : 'la cena resta più semplice')
  if (!lunch.includes('verdura') && optionGroups(x).includes('verdura')) bits.push('recuperi un po’ di verdura')
  return `A pranzo hai mangiato ${LIST.format(lunch)}${bits.length ? `: ${bits.join(' e ')}.` : '.'}`
}

export function planWeek(p: {
  start: string; shifts: Shift[]; dishes: CanteenDish[]; overrides: PlanOverride[]; settings: Settings; target?: number; taste?: Profile['taste']
}): DayPlan[] {
  const used = new Map<string, number>()
  let yesterday = new Set<string>()
  return weekDays(p.start).map((date) => {
    const shift = p.shifts.find((s) => s.date === date)
    const dayType = dayTypeOf(shift)
    const isCanteen = (slot: Slot) => (slot === 'pranzo' && dayType === 'mattina') || (slot === 'cena' && dayType === 'pomeriggio' && p.settings.canteenDinner)
    const lunchDishes = sortDishes(p.dishes.filter((d) => d.date === date && d.meal === 'pranzo'))
    const eaten = lunchDishes.filter((d) => d.eaten)
    const ctx: Ctx = { date, dayType, used, yesterday, settings: p.settings, taste: p.taste }
    // Solo i piatti davvero scelti guidano la cena: il menu intero contiene alternative tra loro.
    if (eaten.length) ctx.lunch = { groups: [...new Set(eaten.flatMap((d) => groupsOf(d.name)))], names: eaten.map((d) => d.name).join(' ') }

    const meals: PlannedMeal[] = SLOTS.map((slot) => {
      const ov = p.overrides.find((x) => x.date === date && x.slot === slot)
      const ranked = CATALOG
        .filter((x) => x.slots.includes(slot) && x.days.includes(dayType) && usable(x, p.settings.excludedFoods))
        .map((x) => ({ x, s: score(x, slot, ctx) })).sort((a, b) => b.s - a.s).map((r) => r.x)
      const chosen = (ov?.optionId && OPTION[ov.optionId]) || ranked[0]
      const canteen = isCanteen(slot) && !ov?.optionId
      const alternatives = ranked.filter((x) => canteen || x.id !== chosen?.id).slice(0, 3)
      const optional = slot === 'serale' || slot === 'spuntino'
      if (canteen) return { slot, source: 'mensa', ings: [], alternatives, optional }
      if (slot === 'pranzo' && !eaten.length && chosen) ctx.lunch = { groups: optionGroups(chosen), names: chosen.name }
      const why = slot === 'cena' && eaten.length && chosen && !ov?.optionId ? whyDinner(ctx.lunch!.groups, chosen) : undefined
      return { slot, source: 'casa', option: chosen, ings: chosen?.ings ?? [], alternatives, optional, why }
    })
    const today = new Set<string>()
    for (const m of meals) if (m.option) { used.set(m.option.id, (used.get(m.option.id) ?? 0) + 1); today.add(m.option.id) }
    yesterday = today

    const factor = portionFactor(meals.filter((m) => m.slot !== 'serale').map((m) => ({ ings: m.ings, canteen: m.source === 'mensa' })), p.target, p.settings.portionLevel)
    for (const m of meals) {
      const ov = p.overrides.find((x) => x.date === date && x.slot === m.slot)
      const h = ov?.hunger === 'più' ? 1.2 : ov?.hunger === 'meno' ? 0.85 : 1
      m.ings = scaleIngs(m.ings, factor * h).map(([id, g]) => [id, ov?.grams?.[id] ?? g])
    }
    return { date, dayType, shift, meals }
  })
}

/** Indicazioni pratiche per il vassoio della mensa, dove non si può pesare nulla. */
export function canteenGuide(category: DishCategory, name: string): string {
  const g = groupsOf(name)
  if (category === 'primo') return g.includes('cereali') && /ris/i.test(name) ? '1 piatto medio, circa 200 g cotto (80 g a crudo)' : '1 piatto medio, circa 180 g cotto (80 g a crudo)'
  if (category === 'zuppa') return '1 piatto fondo, circa 300 g'
  if (category === 'contorno') return g.includes('patate') ? 'circa 200 g: conta come pane o pasta' : 'mezzo piatto o più, circa 200 g'
  if (category === 'dessert') return g.includes('frutta') ? '1 frutto, circa 150 g' : '1 porzione, se ti va'
  if (g.includes('pesce')) return '1 filetto, circa 120 g cotto (150 g a crudo)'
  if (g.includes('uova')) return '2 uova o 1 fetta di frittata'
  if (g.includes('legumi')) return 'circa 150 g cotti, 3 mestolini'
  if (g.includes('formaggio')) return '100 g se fresco, 50 g se stagionato'
  return '1 porzione, circa 75 g cotto (100 g a crudo)'
}

const CAT_ORDER: DishCategory[] = ['zuppa', 'primo', 'secondo', 'contorno', 'dessert']
/** Riconosce la categoria di un piatto dal nome; è una proposta, sempre modificabile. */
export function guessCategory(name: string): DishCategory {
  const g = groupsOf(name)
  if (/zupp|minestr|vellutat|passato|crema di|brodo|pastina/i.test(name)) return 'zuppa'
  if (/dolce|dessert|torta|crostata|budino|gelato|tiramis|yogurt|macedonia|panna cotta/i.test(name)) return 'dessert'
  if (/insalata di (riso|farro|pasta|orzo)|risott|past[ae]\b|gnocch|lasagn|spaghett|penne|fusill|raviol|tortell|rigaton|tagliatell|orecchiett|farfall|maccheron|polenta|cous ?cous|\briso\b/i.test(name)) return 'primo'
  if (/^(insalat|patat|pur|verdur|fagiolini|carot|spinac|zucchin|finocch|broccol|contorn)/i.test(name.trim())) return 'contorno'
  if (g.some((k) => PROTEIN.includes(k))) return 'secondo'
  if (g.includes('verdura') || g.includes('patate')) return 'contorno'
  if (g.includes('frutta')) return 'dessert'
  return 'secondo'
}
export const sortDishes = (d: CanteenDish[]) => [...d].sort((a, b) => CAT_ORDER.indexOf(a.category) - CAT_ORDER.indexOf(b.category))

export interface ShoppingRow { foodId: string; g: number; days: number }
export function shoppingFrom(plan: DayPlan[], from = ''): ShoppingRow[] {
  const m = new Map<string, ShoppingRow>()
  for (const d of plan) if (d.date >= from) for (const meal of d.meals) {
    if (meal.slot === 'serale') continue // facoltativo: niente acquisti inutili
    for (const [id, g] of meal.ings) {
      const r = m.get(id) ?? { foodId: id, g: 0, days: 0 }
      r.g += g; r.days++
      m.set(id, r)
    }
  }
  return [...m.values()]
}
export function shoppingQty(id: string, g: number): string {
  const f = FOOD[id]
  if (id === 'olio') return `${Math.ceil(g / 9.2)} ml`
  if (id === 'uova') return `${Math.round(g / 55)} uova`
  if (f.piece && f.group === 'yogurt') return `${Math.ceil(g / f.home[0])} vasetti da ${f.home[0]} g`
  return g >= 1000 ? `${String(Math.ceil(g / 100) / 10).replace('.', ',')} kg` : `${Math.ceil(g / 10) * 10} g`
}
