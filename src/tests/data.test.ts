import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { exportCsv, exportJson, readBackup, restore, wipe } from '../lib/backup'
import { changesSince, db, remove, save } from '../lib/db'
import { compareDay, importCsv, importJson, parseCsv, parseDate } from '../lib/importers'

describe('importazione attività', () => {
  it('CSV italiano, con duplicati e righe rotte', () => {
    const r = importCsv('\uFEFFData;Passi;Distanza (km);Calorie;Minuti attività\r\n02/03/2026;8.432;6,1;310;45\r\n02/03/2026;8.432;6,1;310;45\r\n03/03/2026;10250;7,4;;\r\nboh;1;1;1;1\r\n')
    expect(r.days).toEqual([
      { date: '2026-03-02', steps: 8432, distanceKm: 6.1, activeKcal: 310, minutes: 45 },
      { date: '2026-03-03', steps: 10250, distanceKm: 7.4, activeKcal: undefined, minutes: undefined },
    ])
    expect(r.duplicates).toBe(1); expect(r.warnings).toHaveLength(1)
  })
  it('CSV inglese in metri, con righe orarie da sommare', () => {
    const r = importCsv('Date,Steps,Distance (m)\n2026-03-02 08:00,1000,700\n2026-03-02 09:00,1000,700\n2026-03-02 09:00,1000,700\n')
    expect(r.days[0]).toMatchObject({ steps: 2000, distanceKm: 1.4 }); expect(r.duplicates).toBe(1)
  })
  it('foglio Huawei salvato come CSV, con JSON nella cella', () => {
    const r = importCsv('recordDay,timeZone,sportBasicInfo\n20260302,+0100,"{""steps"":9100,""distance"":6500,""calorie"":280000,""duration"":70}"\n')
    expect(r.days).toEqual([{ date: '2026-03-02', steps: 9100, distanceKm: 6.5, activeKcal: 280, minutes: 70 }])
  })
  it('JSON Huawei: allenamenti e sonno', () => {
    const t = Date.UTC(2026, 2, 2, 16)
    const r = importJson(JSON.stringify([
      { recordId: 'a1', startTime: t, timeZone: '+0100', summaryData: JSON.stringify({ sportType: 5, totalTime: 1800000, totalDistance: 2500, totalCalories: 120000 }) },
      { type: 700013, recordId: 's1', timeZone: '+0100', summaryData: JSON.stringify({ fallAsleepTime: Date.UTC(2026, 2, 2, 19, 30) / 1000, wakeupTime: Date.UTC(2026, 2, 3, 2, 15) / 1000 }) },
    ]))
    expect(r.workouts[0]).toMatchObject({ id: 'huawei-a1', date: '2026-03-02', type: 'Camminata', minutes: 30, distanceKm: 2.5, kcal: 120 })
    expect(r.sleep[0]).toMatchObject({ date: '2026-03-03', bed: '20:30', wake: '03:15', hours: 6.75 })
  })
  it('errori chiari su file sbagliati', () => {
    expect(() => importCsv('a;b\n1;2')).toThrow(/data/)
    expect(() => importJson('{')).toThrow(/JSON/)
    expect(() => importJson('[{"x":1}]')).toThrow(/riconosciuto/)
    expect(() => importJson('{"app":"il-mio-percorso"}')).toThrow(/Ripristina/)
  })
  it('formati data e virgolette', () => {
    expect(parseDate(20260302)?.date).toBe('2026-03-02'); expect(parseDate('31/02/2026')).toBeUndefined()
    expect(parseCsv('a;b\n"x;1";"d ""q"""\n')[1]).toEqual(['x;1', 'd "q"'])
  })
  it('confronto con i dati presenti', () => {
    const old = { id: 'd', date: 'd', steps: 10, minutes: 5, source: 'manuale' as const, updatedAt: 0 }
    expect(compareDay({ date: 'd', steps: 10 }, old)).toBe('identico')
    expect(compareDay({ date: 'd', steps: 11 }, old)).toBe('diverso'); expect(compareDay({ date: 'd' })).toBe('nuovo')
  })
})

describe('archivio e backup', () => {
  beforeEach(() => wipe())
  const meal = { id: 'm1', date: '2026-03-02', slot: 'cena' as const, time: '18:30', items: [{ name: 'Risotto; "zucca"', qty: 70.5, unit: 'g', state: 'crudo' as const }] }

  it('salva, cancella e traccia le modifiche', async () => {
    await save(db.weights, { id: 'w1', date: '2026-03-02', kg: 70 })
    await remove(db.weights, 'w1')
    expect(await db.weights.count()).toBe(0)
    expect((await changesSince(0)).deleted[0]).toMatchObject({ table: 'weights', recId: 'w1' })
    await save(db.weights, { id: 'w1', date: '2026-03-02', kg: 70 })
    expect((await changesSince(0)).deleted).toEqual([])
  })
  it('backup completo e ripristino, foto comprese', async () => {
    await save(db.meals, { ...meal, photo: new Blob([new Uint8Array([1, 2, 255])], { type: 'image/jpeg' }) })
    await save(db.weights, { id: 'w1', date: '2026-03-02', kg: 70 })
    const text = await exportJson()
    await wipe()
    await restore(readBackup(text), 'sostituisci')
    const m = (await db.meals.get('m1'))!
    expect(m.items).toEqual(meal.items)
    expect(JSON.parse(await exportJson()).tables.meals[0].photo).toEqual({ __blob: 'image/jpeg', data: 'AQL/' })
    expect(JSON.parse(await exportJson(false)).tables.meals[0].photo).toBeUndefined()
  })
  it('unisci tiene il dato più recente', async () => {
    await save(db.weights, { id: 'w1', date: '2026-03-02', kg: 70 })
    const old = await exportJson()
    await new Promise((r) => setTimeout(r, 5))
    await save(db.weights, { id: 'w1', date: '2026-03-02', kg: 69.5 })
    await restore(readBackup(old), 'unisci')
    expect((await db.weights.get('w1'))!.kg).toBe(69.5)
  })
  it('un backup danneggiato viene rifiutato senza toccare i dati', async () => {
    await save(db.weights, { id: 'w1', date: '2026-03-02', kg: 70 })
    for (const bad of ['{', '{}', '{"app":"il-mio-percorso","version":1,"tables":{"weights":[{"kg":1}]}}', '{"app":"il-mio-percorso","version":9,"tables":{}}'])
      expect(() => readBackup(bad)).toThrow()
    expect(await db.weights.count()).toBe(1)
  })
  it('CSV per Excel italiano', async () => {
    await save(db.meals, meal)
    const { csv } = await exportCsv('diario')
    expect(csv).toContain('"Risotto; ""zucca""";70,5;g;crudo')
  })
})
