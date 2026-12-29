import { useLiveQuery } from 'dexie-react-hooks'
import { Copy, Plus, Settings2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNow, useSettings, useWeekPlan } from '../hooks'
import { db, remove, save, uid } from '../lib/db'
import { addDays, longDate, nowTime, toMin } from '../lib/dates'
import { FOOD } from '../lib/foods'
import { dayTypeOf } from '../lib/schedule'
import type { PlannedMeal } from '../lib/plan'
import { SLOT_LABEL, SLOTS, type Meal, type MealItem, type Slot } from '../lib/types'
import { Button, Card, Empty, Field, IconButton, Page, Photo, Sheet, Stepper, useUi } from '../ui'
import { itemText, MealForm, type MealDraft } from './MealForm'

export const planItems = (m: PlannedMeal): MealItem[] => m.ings.map(([id, g]) => (id === 'uova' ? { name: 'Uova', qty: Math.round(g / 55), unit: 'pezzo' } : { name: FOOD[id].name, qty: g, unit: 'g', state: FOOD[id].state }))

export default function Diario() {
  const now = useNow(), settings = useSettings(), { run } = useUi()
  const [day, setDay] = useState(now.date)
  const [form, setForm] = useState<{ draft: MealDraft; isNew: boolean }>()
  const [copy, setCopy] = useState<Meal>(), [copyTo, setCopyTo] = useState(now.date), [manage, setManage] = useState(false)
  const meals = useLiveQuery(() => db.meals.where('date').equals(day).toArray(), [day])
  const templates = useLiveQuery(() => db.templates.orderBy('order').toArray()) ?? []
  const shift = useLiveQuery(() => db.shifts.get(day), [day])
  const plan = useWeekPlan(day)?.find((d) => d.date === day)
  const times = settings.times[dayTypeOf(shift)].meals
  const blank = (slot: Slot, x: Partial<MealDraft> = {}) => setForm({ isNew: true, draft: { id: uid(), date: day, slot, time: day === now.date ? nowTime() : times[slot], items: [], ...x } })
  // Pasto suggerito per "Nuovo": quello con l'orario più vicino ad adesso.
  const near = SLOTS.reduce((a, b) => (Math.abs(toMin(times[b]) - toMin(now.time)) < Math.abs(toMin(times[a]) - toMin(now.time)) ? b : a))
  return (
    <Page title="Diario" action={<Button small onClick={() => blank(near)}><Plus size={18} />Nuovo pasto</Button>}>
      <Stepper label={day === now.date ? 'Oggi' : longDate(day)} onPrev={() => setDay(addDays(day, -1))} onNext={() => setDay(addDays(day, 1))} onReset={day !== now.date ? () => setDay(now.date) : undefined} resetLabel="Torna a oggi" />
      <section aria-label="Pasti abituali"><div className="mb-1 flex items-center justify-between"><h2 className="text-sm font-bold text-muted">Pasti abituali</h2><Button small variant="ghost" onClick={() => setManage(true)}><Settings2 size={16} />Gestisci</Button></div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">{templates.map((t) => <Button key={t.id} small variant="soft" className="min-h-11 shrink-0" onClick={() => blank(t.slot, { time: t.time, items: t.items })}>{t.name}</Button>)}
          {!templates.length && <p className="text-sm text-muted">Apri un pasto e scegli “Salva tra i pasti abituali”.</p>}</div></section>
      {meals && SLOTS.map((slot) => {
        const list = meals.filter((m) => m.slot === slot).sort((a, b) => a.time.localeCompare(b.time)), p = plan?.meals.find((m) => m.slot === slot)
        return (
          <Card key={slot} title={SLOT_LABEL[slot]} action={<IconButton label={`Aggiungi a ${SLOT_LABEL[slot]}`} className="-my-2 -mr-2" onClick={() => blank(slot)}><Plus size={20} /></IconButton>}>
            {list.map((m) => (
              <div key={m.id} className="flex items-start gap-1 border-t border-stone-line py-2 first-of-type:border-0">
                <button type="button" className="flex min-h-11 flex-1 gap-3 text-left" aria-label={`Modifica ${SLOT_LABEL[slot]} delle ${m.time}`} onClick={() => setForm({ draft: m, isNew: false })}>
                  <span className="pt-0.5 text-sm tabular-nums text-muted">{m.time}</span>
                  <span className="min-w-0 flex-1">{m.items.map((i, k) => <span key={k} className="block">{itemText(i)}</span>)}{m.notes && <span className="block text-sm text-muted">{m.notes}</span>}
                    {(m.hunger || m.fullness) && <span className="block text-sm text-muted">{[m.hunger && `Fame ${m.hunger}/5`, m.fullness && `Sazietà ${m.fullness}/5`].filter(Boolean).join(', ')}</span>}</span>
                  {m.photo && <Photo blob={m.photo} alt="" className="size-14 rounded-lg object-cover" />}</button>
                <IconButton label="Duplica pasto" onClick={() => { setCopyTo(now.date); setCopy(m) }}><Copy size={18} /></IconButton>
              </div>))}
            {!list.length && (p?.option
              ? <div className="flex items-center gap-3"><p className="flex-1 text-muted">Dal menu: {p.option.name}</p><Button small variant="soft" onClick={() => blank(slot, { items: planItems(p), source: 'piano' })}>Usa</Button></div>
              : <p className="text-muted">{p?.source === 'mensa' ? 'In mensa: scegli i piatti dalla sezione Mensa oppure scrivili qui.' : 'Niente registrato.'}</p>)}
          </Card>)
      })}
      {form && <MealForm key={form.draft.id} {...form} onClose={() => setForm(undefined)} />}
      {copy && <Sheet title="Duplica pasto" onClose={() => setCopy(undefined)} footer={<Button onClick={async () => { const { photo: _p, hunger: _h, fullness: _f, source: _s, ...r } = copy; if (await run(() => save<Meal>(db.meals, { ...r, id: uid(), date: copyTo }), `Copiato in ${longDate(copyTo).toLowerCase()}`)) { setCopy(undefined); setDay(copyTo) } }}>Duplica</Button>}>
        <p>{copy.items.map(itemText).join(', ')}</p><Field type="date" label="In quale giorno" value={copyTo} onChange={(e) => e.target.value && setCopyTo(e.target.value)} />
        <p className="text-sm text-muted">Foto, fame e sazietà non vengono copiate.</p></Sheet>}
      {manage && <Sheet title="Pasti abituali" onClose={() => setManage(false)}>
        {templates.length ? <ul className="divide-y divide-stone-line">{templates.map((t) => <li key={t.id} className="flex items-center gap-2 py-2"><div className="flex-1"><Field label={`${SLOT_LABEL[t.slot]}, ${t.time}`} defaultValue={t.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== t.name) void run(() => save(db.templates, { ...t, name }), 'Nome aggiornato') }} hint={t.items.map(itemText).join(', ')} /></div>
          <IconButton label={`Elimina ${t.name}`} onClick={() => run(() => remove(db.templates, t.id), 'Eliminato', () => save(db.templates, t))}><Trash2 size={18} /></IconButton></li>)}</ul> : <Empty>Nessun pasto abituale.</Empty>}
        <p className="text-sm text-muted">Per aggiungerne uno: apri un pasto e scegli “Salva tra i pasti abituali”.</p></Sheet>}
    </Page>
  )
}
