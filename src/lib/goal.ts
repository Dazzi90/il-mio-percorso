import { addDays, diffDays } from './dates'
import type { Activity, Goal, Phase, Profile } from './types'

export const round1 = (n: number) => Math.round(n * 10) / 10
/** Ritmo massimo che l'app propone: 0,7% del peso a settimana e mai oltre 0,5 kg. */
export const maxPace = (kg: number) => Math.min(0.5, kg * 0.007)
export const gentlePace = (kg: number) => Math.min(0.4, kg * 0.0055)
export const minHealthyWeight = (cm: number) => Math.ceil(18.5 * (cm / 100) ** 2 * 2) / 2

export interface GoalEval {
  diff: number
  weeks?: number
  pace?: number
  status: 'ok' | 'veloce' | 'sottopeso' | 'raggiunto' | 'aumento' | 'data' | 'cautela'
  /** Stima orientativa, in settimane, dal ritmo più rapido accettabile a quello lento. */
  estimate?: [number, number]
  alternative?: { date?: string; weight?: number; pace?: number; weightByDate?: number }
}

export function evaluateGoal(p: {
  current: number; target: number; today: string; targetDate?: string; heightCm?: number; specialCare?: boolean
}): GoalEval {
  const diff = round1(p.current - p.target)
  if (p.heightCm && p.target < minHealthyWeight(p.heightCm))
    return { diff, status: 'sottopeso', alternative: { weight: minHealthyWeight(p.heightCm) } }
  if (diff < 0) return { diff, status: 'aumento' }
  if (diff === 0) return { diff, status: 'raggiunto' }
  if (p.specialCare) return { diff, status: 'cautela' }
  const max = maxPace(p.current), gentle = gentlePace(p.current)
  const estimate: [number, number] = [Math.ceil(diff / max), Math.ceil(diff / 0.25)]
  if (!p.targetDate) return { diff, status: 'ok', estimate }
  const days = diffDays(p.today, p.targetDate)
  if (days <= 0) return { diff, status: 'data', estimate, alternative: { date: addDays(p.today, Math.ceil(diff / gentle) * 7), pace: gentle } }
  const weeks = days / 7
  const pace = diff / weeks
  if (pace <= max) return { diff, weeks, pace, status: 'ok', estimate }
  return {
    diff, weeks, pace, status: 'veloce', estimate,
    alternative: { date: addDays(p.today, Math.ceil(diff / gentle) * 7), pace: gentle, weightByDate: round1(p.current - gentle * weeks) },
  }
}

export const progress = (g: Pick<Goal, 'startWeight' | 'targetWeight'>, current: number) => {
  const tot = g.startWeight - g.targetWeight
  return tot <= 0 ? undefined : Math.max(0, Math.min(1, (g.startWeight - current) / tot))
}

const PAL: Record<Activity, number> = { seduto: 1.4, misto: 1.5, 'in piedi': 1.6, pesante: 1.75 }

export interface Energy { maintenance: number; target: number; deficit: number; range: [number, number] }

export function missingForEnergy(p: Profile | undefined): string[] {
  if (!p) return ['profilo']
  const m: string[] = []
  if (!p.sex) m.push('sesso')
  if (!p.birthYear) m.push('anno di nascita')
  if (!p.heightCm) m.push('altezza')
  return m
}

/** Mifflin-St Jeor × livello di attività. Undefined se manca un dato: nessun valore viene supposto. */
export function estimateEnergy(p: Profile | undefined, kg: number | undefined, phase: Phase, year: number, losing = true): Energy | undefined {
  if (!p || !kg || p.specialCare || p.sex === 'nd' || missingForEnergy(p).length) return
  const age = year - p.birthYear!
  if (age < 18) return
  const bmr = 10 * kg + 6.25 * p.heightCm! - 5 * age + (p.sex === 'm' ? 5 : -161)
  const maintenance = bmr * PAL[p.activity]
  const wanted = phase === 'dimagrimento' && losing ? gentlePace(kg) * 1100 : 0 // ~7700 kcal per kg / 7 giorni
  const target = Math.max(maintenance - Math.min(wanted, maintenance * 0.18, 450), bmr)
  const r = (n: number) => Math.round(n / 50) * 50
  return { maintenance: r(maintenance), target: r(target), deficit: Math.round(maintenance - target), range: [r(target * 0.92), r(target * 1.08)] }
}
