export interface Rec { id: string; updatedAt: number }

export type ShiftKind = 'mattina' | 'pomeriggio' | 'riposo' | 'ferie' | 'personalizzato'
export type DayType = 'mattina' | 'pomeriggio' | 'riposo'
export type Slot = 'colazione' | 'spuntino' | 'pranzo' | 'merenda' | 'cena' | 'serale'
export type Phase = 'preparazione' | 'dimagrimento' | 'mantenimento'
export type Sex = 'f' | 'm' | 'nd'
export type Activity = 'seduto' | 'misto' | 'in piedi' | 'pesante'

export interface Profile extends Rec {
  name?: string
  sex?: Sex
  birthYear?: number
  heightCm?: number
  activity: Activity
  taste: 'salato' | 'dolce' | 'indifferente'
  conditions?: string
  /** Gravidanza, allattamento, patologie, farmaci, disturbi alimentari: disattiva stime e riduzioni. */
  specialCare: boolean
  onboarded: boolean
}

export interface Goal extends Rec {
  type: 'dimagrimento' | 'mantenimento'
  startWeight: number
  startDate: string
  targetWeight: number
  targetDate?: string
  phase: Phase
  phaseStart: string
}

export interface Shift extends Rec { // id = data
  date: string
  kind: ShiftKind
  start?: string
  end?: string
  dayType?: DayType
  note?: string
}

export type DishCategory = 'primo' | 'secondo' | 'contorno' | 'zuppa' | 'dessert'
export interface CanteenMenu extends Rec { week: string; photo: Blob; createdAt: number }
export interface CanteenDish extends Rec {
  date: string
  meal: 'pranzo' | 'cena'
  category: DishCategory
  name: string
  eaten: boolean
  qty?: string
}

export interface MealItem { name: string; qty?: number; unit: string; state?: '' | 'crudo' | 'cotto' }
export interface Meal extends Rec {
  date: string
  slot: Slot
  time: string
  items: MealItem[]
  photo?: Blob
  notes?: string
  hunger?: number
  fullness?: number
  source?: 'mensa' | 'piano'
}
export interface Template extends Rec { name: string; slot: Slot; time: string; items: MealItem[]; order: number }

export interface CustomFood extends Rec {
  name: string
  portion: number
  unit: string
  state: '' | 'crudo' | 'cotto'
  household?: string
  notes?: string
}

export interface ActivityDay extends Rec { // id = data
  date: string
  steps?: number
  distanceKm?: number
  activeKcal?: number
  minutes?: number
  source: 'manuale' | 'csv' | 'json'
}
export interface Workout extends Rec {
  date: string
  type: string
  minutes?: number
  distanceKm?: number
  kcal?: number
  source: 'manuale' | 'csv' | 'json'
}
export interface Sleep extends Rec { // id = data del risveglio
  date: string
  bed: string
  wake: string
  hours: number
  quality?: number
}
export interface Weight extends Rec { date: string; kg: number; note?: string }
export interface Water extends Rec { date: string; time: string; ml: number }

export interface DayTimes { wake: string; coffee?: string; meals: Record<Slot, string>; sleep: string }
export interface Settings extends Rec {
  waterTargetMl: number
  stepTarget: number
  /** Preferenza generale: 0 = standard. Ogni livello vale circa il 10%. */
  portionLevel: -1 | 0 | 1
  times: Record<DayType, DayTimes>
  excludedFoods: string[]
  canteenDinner: boolean
  lastBackup?: number
  seedOffset: number
}
export interface PlanOverride extends Rec { // id = data:pasto
  date: string
  slot: Slot
  optionId?: string
  grams?: Record<string, number>
  hunger?: 'meno' | 'più'
}
export interface ShoppingItem extends Rec { week: string; name: string; custom: boolean; checked: boolean }
export interface Tombstone extends Rec { table: string; recId: string }

export const SLOTS: Slot[] = ['colazione', 'spuntino', 'pranzo', 'merenda', 'cena', 'serale']
export const SLOT_LABEL: Record<Slot, string> = {
  colazione: 'Colazione', spuntino: 'Spuntino', pranzo: 'Pranzo', merenda: 'Merenda', cena: 'Cena', serale: 'Spuntino serale',
}
export const SHIFT_LABEL: Record<ShiftKind, string> = {
  mattina: 'Mattina', pomeriggio: 'Pomeriggio', riposo: 'Riposo', ferie: 'Ferie', personalizzato: 'Personalizzato',
}
export const CATEGORIES: DishCategory[] = ['primo', 'secondo', 'contorno', 'zuppa', 'dessert']
export const CATEGORY_LABEL: Record<DishCategory, string> = {
  primo: 'Primi', secondo: 'Secondi', contorno: 'Contorni', zuppa: 'Zuppe', dessert: 'Dessert',
}
