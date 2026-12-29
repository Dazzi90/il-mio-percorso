import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNow, useWeekPlan } from '../hooks'
import { db, remove, save, uid } from '../lib/db'
import { addDays, weekLabel, weekStart } from '../lib/dates'
import { FOOD, type Dept } from '../lib/foods'
import { shoppingFrom, shoppingQty } from '../lib/plan'
import { Button, Card, Check, cx, Empty, IconButton, Page, Stepper, useUi } from '../ui'
const DEPTS: Dept[] = ['Ortofrutta', 'Pane e cereali', 'Carne, pesce e uova', 'Latte e formaggi', 'Surgelati', 'Dispensa']

export default function Spesa() {
  const now = useNow(), { run } = useUi()
  const [day, setDay] = useState(now.date), [rest, setRest] = useState(false), [name, setName] = useState('')
  const week = weekStart(day), current = week === weekStart(now.date), plan = useWeekPlan(day)
  const saved = useLiveQuery(() => db.shopping.where('week').equals(week).toArray(), [week]) ?? []
  const rows = plan ? shoppingFrom(plan, current && rest ? now.date : '') : []
  const custom = saved.filter((s) => s.custom)
  const isOn = (id: string) => saved.some((s) => s.id === `${week}:${id}` && s.checked)
  const done = rows.filter((r) => isOn(r.foodId)).length + custom.filter((c) => c.checked).length, tot = rows.length + custom.length
  const add = async () => { if (name.trim() && await run(() => save(db.shopping, { id: uid(), week, name: name.trim(), custom: true, checked: false }))) setName('') }
  return (
    <Page title="Lista della spesa" back sub={tot ? `${done} di ${tot} presi` : undefined}>
      <Stepper label={weekLabel(week)} onPrev={() => setDay(addDays(day, -7))} onNext={() => setDay(addDays(day, 7))} onReset={!current ? () => setDay(now.date) : undefined} resetLabel="Questa settimana" />
      {current && <Check checked={rest} onChange={setRest}>Solo da oggi a domenica</Check>}
      {plan && !rows.length && <Empty>Il menu di questi giorni non richiede acquisti.</Empty>}
      {DEPTS.map((d) => { const l = rows.filter((r) => FOOD[r.foodId].dept === d); return l.length > 0 && <Card key={d} title={d} className="[&_label]:border-t [&_label]:border-stone-line [&_label:first-of-type]:border-0">{l.map((r) => { const on = isOn(r.foodId); return <Check key={r.foodId} checked={on} onChange={(checked) => run(() => save(db.shopping, { id: `${week}:${r.foodId}`, week, name: FOOD[r.foodId].name, custom: false, checked }))}>
        <span className={cx('flex justify-between gap-3', on && 'text-muted line-through')}><span>{FOOD[r.foodId].name}</span><span className="shrink-0 text-muted">{shoppingQty(r.foodId, r.g)}</span></span></Check> })}</Card> })}
      <Card title="Altro da comprare">
        {custom.map((c) => <div key={c.id} className="flex"><Check className="flex-1" checked={c.checked} onChange={(checked) => run(() => save(db.shopping, { ...c, checked }))}><span className={cx(c.checked && 'text-muted line-through')}>{c.name}</span></Check><IconButton label={`Elimina ${c.name}`} onClick={() => run(() => remove(db.shopping, c.id), 'Eliminato', () => save(db.shopping, c))}><Trash2 size={17} /></IconButton></div>)}
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void add() }}><input className="field" aria-label="Nuovo articolo" placeholder="Es. detersivo" value={name} onChange={(e) => setName(e.target.value)} /><Button type="submit" variant="soft">Aggiungi</Button></form>
      </Card>
      <p className="text-sm text-muted">Quantità per una persona, pasti in mensa e spuntino serale esclusi. Se cambi il menu, la lista si aggiorna.</p>
    </Page>
  )
}
