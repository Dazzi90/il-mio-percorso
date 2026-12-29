import { addDays, hm, num } from './dates'
import { groupsOf, PROTEIN, type Group } from './foods'
import type { ActivityDay, CanteenDish, Meal, Settings, Sleep, Water, Weight, Workout } from './types'

export interface WeekData {
  start: string; until: string // ultimo giorno trascorso della settimana, incluso
  meals: Meal[]; dishes: CanteenDish[]; activities: ActivityDay[]; workouts: Workout[]
  sleep: Sleep[]; water: Water[]; weights: Weight[]; settings: Settings; losing: boolean
}
export interface Suggestion { text: string; action?: 'porzioni+' | 'porzioni-'; }
export interface Analysis {
  coverage: { label: string; days: number; enough: boolean }[]
  figures: { label: string; value: string; note?: string }[]
  good: string[]; improve: string[]; tips: Suggestion[]; menu: Suggestion[]
}
/** Sotto i 4 giorni di dati un'area non viene commentata. */
export const MIN_DAYS = 4
const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
const days = (r: { date: string }[]) => new Set(r.map((x) => x.date)).size

export function weeklyWeightRate(weights: Weight[], until: string): number | undefined {
  // Pendenza su almeno 3 pesate in almeno 3 settimane: una singola oscillazione non basta.
  const w = weights.filter((x) => x.date <= until && x.date > addDays(until, -42)).sort((a, b) => a.date.localeCompare(b.date))
  if (w.length < 3) return
  const t = w.map((x) => new Date(x.date).getTime() / 6048e5)
  if (t[t.length - 1] - t[0] < 2) return
  const mt = avg(t), mk = avg(w.map((x) => x.kg))
  return t.reduce((s, x, i) => s + (x - mt) * (w[i].kg - mk), 0) / t.reduce((s, x) => s + (x - mt) ** 2, 0)
}

export function analyzeWeek(d: WeekData): Analysis {
  const good: string[] = [], improve: string[] = [], tips: Suggestion[] = [], menu: Suggestion[] = []
  const figures: Analysis['figures'] = []
  const eaten = d.dishes.filter((x) => x.eaten)
  const mealDays = days([...d.meals, ...eaten]), waterDays = days(d.water)
  const stepRows = d.activities.filter((a) => a.steps !== undefined)
  const coverage = [
    { label: 'Pasti', days: mealDays }, { label: 'Passi', days: days(stepRows) },
    { label: 'Sonno', days: d.sleep.length }, { label: 'Acqua', days: waterDays },
  ].map((c) => ({ ...c, enough: c.days >= MIN_DAYS }))

  // Alimentazione. I piatti già riportati nel diario non vengono contati due volte.
  const logged = new Set(d.meals.filter((m) => m.source === 'mensa').map((m) => `${m.date}-${m.slot}`))
  const extra = eaten.filter((x) => !logged.has(`${x.date}-${x.meal}`))
  if (mealDays >= MIN_DAYS) {
    const names = [...d.meals.flatMap((m) => m.items.map((i) => ({ date: m.date, name: i.name }))), ...extra.map((x) => ({ date: x.date, name: x.name }))]
    const count = new Map<Group, Set<string>>()
    for (const n of names) for (const g of groupsOf(n.name)) count.set(g, (count.get(g) ?? new Set()).add(n.date))
    const on = (g: Group) => count.get(g)?.size ?? 0
    figures.push({ label: 'Gruppi alimentari diversi', value: String(count.size), note: 'riconosciuti dai nomi degli alimenti' })
    const recognized = names.filter((n) => groupsOf(n.name).length).length
    if (count.size >= 7) good.push(`Buona varietà: ${count.size} gruppi alimentari diversi in ${mealDays} giorni.`)
    if (on('verdura') >= mealDays * 0.8) good.push(`Verdura presente in ${on('verdura')} giorni su ${mealDays} registrati.`)
    // I giudizi "manca X" valgono solo se il diario è leggibile e abbastanza pieno.
    else if (recognized / names.length >= 0.7 && names.length >= mealDays * 5) {
      improve.push(`Verdura registrata in ${on('verdura')} giorni su ${mealDays}.`)
      tips.push({ text: 'Tieni in freezer verdure miste per minestrone: coprono una cena in 20 minuti senza spesa fresca.' })
    }
    const prot = PROTEIN.filter((g) => on(g))
    if (prot.length >= 4) good.push('Le fonti proteiche si alternano bene.')
    if (on('carne') >= 5) menu.push({ text: `Carne in ${on('carne')} giorni: la prossima settimana prova a scegliere legumi o pesce due volte, anche in mensa.` })
    if (!on('legumi') && names.length >= mealDays * 5) menu.push({ text: 'Nessun legume registrato: nel menu trovi pasta e ceci, zuppa di lenticchie e risi e bisi.' })
  }
  if (eaten.length) figures.push({ label: 'Pasti in mensa', value: String(new Set(eaten.map((x) => x.date + x.meal)).size) })
  const withQty = d.meals.flatMap((m) => m.items)
  if (withQty.length) figures.push({ label: 'Alimenti con quantità', value: `${withQty.filter((i) => i.qty).length} su ${withQty.length}` })

  // Fame e sazietà: servono almeno 5 pasti valutati in giorni diversi.
  const rated = d.meals.filter((m) => m.fullness && ['pranzo', 'cena', 'colazione'].includes(m.slot))
  if (rated.length >= 5 && days(rated) >= 3) {
    const low = rated.filter((m) => m.fullness! <= 2).length, high = rated.filter((m) => m.fullness === 5).length
    if (low / rated.length >= 0.5) {
      improve.push(`In ${low} pasti su ${rated.length} la sazietà era bassa.`)
      if (d.settings.portionLevel < 1) menu.push({ text: 'Aumentare di circa il 10% cereali e fonti proteiche.', action: 'porzioni+' })
      else tips.push({ text: 'Le porzioni sono già al livello più abbondante: aggiungi pane o legumi ai pasti che saziano meno.' })
    } else if (high / rated.length >= 0.6 && d.settings.portionLevel > -1) {
      menu.push({ text: 'Spesso la sazietà è al massimo: se ti sembra troppo, puoi alleggerire le porzioni di circa il 10%.', action: 'porzioni-' })
    } else good.push('Le porzioni sembrano adatte alla tua fame.')
  }

  // Attività
  if (stepRows.length >= MIN_DAYS) {
    const m = avg(stepRows.map((a) => a.steps!))
    figures.push({ label: 'Passi, media', value: num(m), note: `su ${stepRows.length} giorni` })
    if (m >= d.settings.stepTarget) good.push(`Media di ${num(m)} passi, sopra il tuo riferimento.`)
    else {
      improve.push(`Media di ${num(m)} passi, riferimento ${num(d.settings.stepTarget)}.`)
      tips.push({ text: 'Nei giorni di riposo bastano 15-20 minuti di camminata dopo pranzo per avvicinarti al riferimento.' })
    }
  }
  if (d.workouts.length) good.push(d.workouts.length === 1 ? 'Un allenamento registrato.' : `${d.workouts.length} allenamenti registrati.`)

  // Sonno
  if (d.sleep.length >= MIN_DAYS) {
    const m = avg(d.sleep.map((s) => s.hours)), short = d.sleep.filter((s) => s.hours < 6).length
    figures.push({ label: 'Sonno, media', value: hm(m), note: `su ${d.sleep.length} notti` })
    if (m >= 7) good.push(`Sonno medio di ${hm(m)}.`)
    else {
      improve.push(`Sonno medio di ${hm(m)}${short ? `, con ${short} ${short === 1 ? 'notte' : 'notti'} sotto le 6 ore` : ''}.`)
      tips.push({ text: 'Nei turni di mattina, per arrivare a 7 ore servirebbe essere a letto intorno alle 20:00. Dove non riesci, un riposo di 20-30 minuti dopo il turno aiuta.' })
    }
  }
  // Acqua: media sui soli giorni registrati
  if (waterDays >= MIN_DAYS) {
    const m = d.water.reduce((s, w) => s + w.ml, 0) / waterDays
    figures.push({ label: 'Acqua, media', value: `${num(m / 1000, 1)} l`, note: `su ${waterDays} giorni` })
    if (m >= d.settings.waterTargetMl * 0.9) good.push('Idratazione vicina o sopra il tuo riferimento.')
    else {
      improve.push(`Acqua registrata: ${num(m / 1000, 1)} litri al giorno.`)
      tips.push({ text: 'Una borraccia da mezzo litro finita entro metà turno copre già un quarto del riferimento.' })
    }
  }
  // Peso
  const rate = weeklyWeightRate(d.weights, d.until)
  if (rate !== undefined) {
    figures.push({ label: 'Peso, tendenza', value: `${rate > 0 ? '+' : ''}${num(rate, 2)} kg/sett.`, note: 'ultime 6 settimane' })
    const kg = d.weights[d.weights.length - 1].kg
    if (rate < -kg * 0.01) {
      improve.push('Il peso scende più in fretta dell’1% a settimana: è troppo.')
      if (d.settings.portionLevel < 1) menu.push({ text: 'Calo troppo rapido: meglio aumentare le porzioni di circa il 10%.', action: 'porzioni+' })
    } else if (d.losing && rate < -0.1) good.push('Il peso scende con un ritmo graduale.')
    else if (!d.losing && Math.abs(rate) <= 0.2) good.push('Peso stabile.')
    else if (d.losing) tips.push({ text: 'Il peso è fermo da qualche settimana. Capita. Prima di ridurre il cibo, controlla che condimenti, assaggi e bevande siano nel diario.' })
  }
  // Mai due proposte opposte insieme.
  const plus = menu.some((x) => x.action === 'porzioni+')
  const seen = new Set<string>()
  const cleanMenu = menu.filter((x) => !(plus && x.action === 'porzioni-') && !(x.action && seen.has(x.action)) && (x.action ? seen.add(x.action) : true))
  return { coverage, figures, good, improve, tips, menu: cleanMenu }
}
