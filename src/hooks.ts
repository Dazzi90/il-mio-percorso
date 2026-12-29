import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db, DEFAULT_SETTINGS } from './lib/db'
import { addDays, nowTime, today, weekStart } from './lib/dates'
import { estimateEnergy } from './lib/goal'
import { planWeek, type DayPlan } from './lib/plan'

export function useNow() {
  const [n, set] = useState(() => ({ date: today(), time: nowTime() }))
  useEffect(() => {
    const tick = () => set((o) => { const v = { date: today(), time: nowTime() }; return v.date === o.date && v.time === o.time ? o : v })
    const h = setInterval(tick, 15000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(h); document.removeEventListener('visibilitychange', tick) }
  }, [])
  return n
}
export const useProfile = () => useLiveQuery(() => db.profile.get('me'))
export const useGoal = () => useLiveQuery(() => db.goals.get('current'))
export const useSettings = () => ({ ...DEFAULT_SETTINGS, ...useLiveQuery(() => db.settings.get('app')) })
export const useWeights = () => useLiveQuery(() => db.weights.orderBy('date').toArray())

/** Fabbisogno indicativo attuale, o undefined se manca anche un solo dato. */
export function useEnergy() {
  const profile = useProfile(), goal = useGoal(), weights = useWeights()
  return useMemo(() => {
    const kg = weights?.at(-1)?.kg
    if (!goal || !kg) return
    return estimateEnergy(profile, kg, goal.phase, new Date().getFullYear(), kg > goal.targetWeight)
  }, [profile, goal, weights])
}

export function useWeekPlan(date: string): DayPlan[] | undefined {
  const start = weekStart(date), end = addDays(start, 6)
  const energy = useEnergy(), profile = useProfile()
  const data = useLiveQuery(async () => {
    const [shifts, dishes, overrides, settings] = await Promise.all([
      db.shifts.where('date').between(start, end, true, true).toArray(), db.canteenDishes.where('date').between(start, end, true, true).toArray(),
      db.planOverrides.where('date').between(start, end, true, true).toArray(), db.settings.get('app'),
    ])
    return { shifts, dishes, overrides, settings: { ...DEFAULT_SETTINGS, ...settings }, start }
  }, [start])
  return useMemo(() => (data && data.start === start ? planWeek({ ...data, target: energy?.target, taste: profile?.taste }) : undefined), [data, energy?.target, profile?.taste, start])
}
