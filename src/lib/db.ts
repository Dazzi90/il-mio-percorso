import Dexie, { type Table } from 'dexie'
import type * as T from './types'
import { DEFAULT_TIMES } from './schedule'

export class PercorsoDB extends Dexie {
  profile!: Table<T.Profile, string>
  goals!: Table<T.Goal, string>
  shifts!: Table<T.Shift, string>
  canteenMenus!: Table<T.CanteenMenu, string>
  canteenDishes!: Table<T.CanteenDish, string>
  meals!: Table<T.Meal, string>
  templates!: Table<T.Template, string>
  foods!: Table<T.CustomFood, string>
  activities!: Table<T.ActivityDay, string>
  workouts!: Table<T.Workout, string>
  sleep!: Table<T.Sleep, string>
  weights!: Table<T.Weight, string>
  hydration!: Table<T.Water, string>
  settings!: Table<T.Settings, string>
  planOverrides!: Table<T.PlanOverride, string>
  shopping!: Table<T.ShoppingItem, string>
  deletions!: Table<T.Tombstone, string>

  constructor(name = 'il-mio-percorso') {
    super(name)
    // Per cambiare struttura: aggiungere version(2) con upgrade(), mai modificare la 1.
    this.version(1).stores({
      profile: 'id', goals: 'id', shifts: 'id, date', canteenMenus: 'id, week', canteenDishes: 'id, date',
      meals: 'id, date', templates: 'id, order', foods: 'id, name', activities: 'id, date', workouts: 'id, date',
      sleep: 'id, date', weights: 'id, date', hydration: 'id, date', settings: 'id', planOverrides: 'id, date',
      shopping: 'id, week', deletions: 'id, updatedAt',
    })
  }
}
export const db = new PercorsoDB()
export const DATA_TABLES = ['profile', 'goals', 'shifts', 'canteenMenus', 'canteenDishes', 'meals', 'templates', 'foods', 'activities',
  'workouts', 'sleep', 'weights', 'hydration', 'settings', 'planOverrides', 'shopping'] as const
export type TableName = (typeof DATA_TABLES)[number]

export const uid = () => crypto.randomUUID()

/**
 * Unico punto di scrittura. Ogni record ha id stabile e updatedAt, ogni cancellazione lascia una traccia:
 * è ciò che serve a una futura sincronizzazione (vedi changesSince).
 */
export async function save<R extends T.Rec>(table: Table<R, string>, rec: Omit<R, 'updatedAt'>): Promise<void> {
  await table.db.transaction('rw', table, table.db.table('deletions'), async () => {
    await table.put({ ...rec, updatedAt: Date.now() } as unknown as R)
    await table.db.table('deletions').delete(`${table.name}:${rec.id}`)
  })
}
export async function remove(table: Table<any, string>, id: string): Promise<void> {
  await table.db.transaction('rw', table, table.db.table('deletions'), async () => {
    await table.delete(id)
    await table.db.table('deletions').put({ id: `${table.name}:${id}`, table: table.name, recId: id, updatedAt: Date.now() })
  })
}
/** Modifiche successive a un istante: il punto di aggancio per un eventuale adattatore cloud. */
export async function changesSince(ts: number, d: PercorsoDB = db) {
  const changed: Record<string, T.Rec[]> = {}
  for (const t of DATA_TABLES) {
    const rows = (await d.table<T.Rec>(t).toArray()).filter((r) => r.updatedAt > ts)
    if (rows.length) changed[t] = rows
  }
  return { changed, deleted: await d.deletions.where('updatedAt').above(ts).toArray() }
}

export const DEFAULT_SETTINGS: T.Settings = {
  id: 'app', updatedAt: 0, waterTargetMl: 2000, stepTarget: 8000, portionLevel: 0,
  times: DEFAULT_TIMES, excludedFoods: [], canteenDinner: false, seedOffset: 0,
}
export const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await db.settings.get('app')) })
export const patchSettings = async (p: Partial<T.Settings>) => save(db.settings, { ...(await getSettings()), ...p, id: 'app' })

/** Pulsanti rapidi ricavati dalle abitudini dichiarate. Le quantità sono porzioni standard da correggere. */
export const HABITS: Omit<T.Template, 'updatedAt'>[] = [
  { id: 'abitudine-caffe', name: 'Caffè', slot: 'colazione', time: '03:30', order: 1, items: [{ name: 'Caffè', qty: 1, unit: 'tazzina' }] },
  { id: 'abitudine-yogurt', name: 'Yogurt e frutta secca', slot: 'colazione', time: '06:35', order: 2, items: [{ name: 'Yogurt bianco', qty: 125, unit: 'g' }, { name: 'Frutta secca', qty: 25, unit: 'g' }] },
  { id: 'abitudine-minestra', name: 'Minestra', slot: 'cena', time: '18:30', order: 3, items: [{ name: 'Minestra di verdure', qty: 1, unit: 'piatto' }] },
  { id: 'abitudine-risotto', name: 'Risotto', slot: 'cena', time: '18:30', order: 4, items: [{ name: 'Risotto', qty: 70, unit: 'g', state: 'crudo' }] },
]

export function dbErrorMessage(e: unknown): string {
  const err = e as { name?: string; inner?: { name?: string }; message?: string }
  const n = err?.inner?.name ?? err?.name
  if (n === 'QuotaExceededError') return 'Spazio del telefono esaurito: il dato non è stato salvato. Elimina qualche foto e riprova.'
  if (n === 'InvalidStateError' || n === 'DatabaseClosedError' || n === 'OpenFailedError' || n === 'MissingAPIError')
    return 'Archivio non accessibile: il dato non è stato salvato. Chiudi e riapri l’app; non usare la navigazione in incognito.'
  return `Operazione non riuscita: ${err?.message ?? 'errore sconosciuto'}`
}
