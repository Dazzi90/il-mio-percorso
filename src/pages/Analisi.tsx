import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useGoal, useNow, useSettings } from '../hooks'
import { analyzeWeek, MIN_DAYS, type Suggestion } from '../lib/analysis'
import { db, patchSettings } from '../lib/db'
import { addDays, weekLabel, weekStart } from '../lib/dates'
import { Button, Card, cx, Note, Page, Stepper, useUi } from '../ui'

export default function Analisi() {
  const now = useNow(), settings = useSettings(), goal = useGoal(), { run } = useUi()
  const [week, setWeek] = useState(weekStart(now.date)), end = addDays(week, 6), until = end < now.date ? end : now.date
  const d = useLiveQuery(async () => {
    const r = <T,>(t: { where: (k: string) => any }) => t.where('date').between(week, until, true, true).toArray() as Promise<T[]>
    const [meals, dishes, activities, workouts, sleep, water, weights] = await Promise.all([r<any>(db.meals), r<any>(db.canteenDishes), r<any>(db.activities), r<any>(db.workouts), r<any>(db.sleep), r<any>(db.hydration), db.weights.where('date').belowOrEqual(until).sortBy('date')])
    return { meals, dishes, activities, workouts, sleep, water, weights }
  }, [week, until])
  if (!d) return null
  const a = analyzeWeek({ ...d, start: week, until, settings, losing: goal?.phase === 'dimagrimento' })
  const apply = (s: Suggestion) => { const old = settings.portionLevel, portionLevel = Math.max(-1, Math.min(1, old + (s.action === 'porzioni+' ? 1 : -1))) as -1 | 0 | 1; return run(() => patchSettings({ portionLevel }), 'Porzioni aggiornate nel menu', () => patchSettings({ portionLevel: old })) }
  const none = !a.good.length && !a.improve.length && !a.menu.length && !a.tips.length
  const List = ({ title, items }: { title: string; items: string[] }) => items.length > 0 && <Card title={title}><ul className="list-disc space-y-1.5 pl-5 marker:text-sage-400">{items.map((x) => <li key={x}>{x}</li>)}</ul></Card>
  return (
    <Page title="Analisi settimanale" back>
      <Stepper label={weekLabel(week)} onPrev={() => setWeek(addDays(week, -7))} onNext={() => week < weekStart(now.date) && setWeek(addDays(week, 7))} />
      <Card title="Dati disponibili"><ul className="grid grid-cols-4 gap-2 text-center">{a.coverage.map((c) => <li key={c.label} className={cx('rounded-xl py-2', c.enough ? 'bg-sage-100' : 'bg-stone-100')}><b className="block text-lg">{c.days}<span className="text-sm font-normal text-muted">/7</span></b><span className="text-sm">{c.label}</span></li>)}</ul>
        <p className="mt-3 text-sm text-muted">Un’area viene commentata solo da {MIN_DAYS} giorni di dati in su. Quello che manca non viene supposto.</p></Card>
      {a.figures.length > 0 && <Card title="In numeri"><dl className="divide-y divide-stone-line">{a.figures.map((f) => <div key={f.label} className="flex items-baseline justify-between gap-3 py-2"><dt>{f.label}{f.note && <span className="block text-sm text-muted">{f.note}</span>}</dt><dd className="shrink-0 font-bold">{f.value}</dd></div>)}</dl></Card>}
      {none && <Note>Dati ancora insufficienti per trarre conclusioni su questa settimana. Pasti, acqua e sonno registrati per {MIN_DAYS} giorni bastano per iniziare.</Note>}
      <List title="Cosa va bene" items={a.good} /><List title="Cosa si può migliorare" items={a.improve} /><List title="Suggerimenti pratici" items={a.tips.map((t) => t.text)} />
      {a.menu.length > 0 && <Card title="Possibili modifiche al menu"><ul className="space-y-3">{a.menu.map((m) => <li key={m.text} className="flex items-center justify-between gap-3"><span>{m.text}</span>{m.action && week === weekStart(now.date) && <Button small variant="soft" onClick={() => apply(m)}>Applica</Button>}</li>)}</ul><p className="mt-3 text-sm text-muted">Il menu cambia solo se lo decidi tu.</p></Card>}
      <p className="text-sm text-muted">Il riepilogo descrive ciò che hai registrato. Non è una valutazione medica, e le calorie dello smartwatch non entrano nei calcoli.</p>
    </Page>
  )
}
