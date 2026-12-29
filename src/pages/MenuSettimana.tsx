import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useNow, useProfile, useSettings, useWeekPlan } from '../hooks'
import { db, patchSettings, remove, save, uid } from '../lib/db'
import { addDays, longDate, nowTime, weekday, weekDays, weekLabel, weekStart } from '../lib/dates'
import { FOOD, household, quantity, swaps } from '../lib/foods'
import type { DayPlan, PlannedMeal } from '../lib/plan'
import { daySchedule } from '../lib/schedule'
import { SHIFT_LABEL, SLOT_LABEL, type PlanOverride } from '../lib/types'
import { Button, Chips, cx, IconButton, Note, NumField, Page, Sheet, Stepper, useUi } from '../ui'
import { planItems } from './Diario'
import { MealForm, type MealDraft } from './MealForm'

export function MealDetail({ day, meal, onClose }: { day: DayPlan; meal: PlannedMeal; onClose: () => void }) {
  const { run } = useUi(), settings = useSettings(), now = useNow()
  const [edit, setEdit] = useState(false), [form, setForm] = useState<MealDraft>()
  const id = `${day.date}:${meal.slot}`
  const patch = (p: Partial<PlanOverride>, msg: string) => run(async () => save<PlanOverride>(db.planOverrides, { ...(await db.planOverrides.get(id)), ...p, id, date: day.date, slot: meal.slot }), msg)
  const time = daySchedule(day.shift, settings.times).find((e) => e.slot === meal.slot)!.time
  const o = meal.option
  if (form) return <MealForm draft={form} isNew onClose={onClose} />
  return (
    <Sheet title={`${SLOT_LABEL[meal.slot]}, ${longDate(day.date).toLowerCase()}`} onClose={onClose} footer={o && <Button onClick={() => setForm({ id: uid(), date: day.date, slot: meal.slot, time: day.date === now.date ? nowTime() : time, items: planItems(meal), source: 'piano' })}>Segna nel diario</Button>}>
      {meal.source === 'mensa' ? <Note tone="sage"><b>Pranzo in mensa.</b> Un primo o una zuppa, un secondo, un contorno: circa 180 g di pasta cotta (80 g a crudo), 75 g di carne cotta (100 g a crudo) e 200 g di verdura. <Link className="font-semibold underline" to="/mensa">Vai ai piatti</Link></Note> : o ? <>
        <div><h3 className="text-xl font-bold">{o.name}</h3><p className="text-muted">Ore {time}, {o.minutes} {o.minutes === 1 ? 'minuto' : 'minuti'} di preparazione{o.portable ? ', si può portare' : ''}</p></div>
        {meal.why && <Note tone="sage">{meal.why}</Note>}
        <div><div className="flex items-center justify-between"><h4 className="font-bold">Ingredienti</h4><Button small variant="ghost" onClick={() => setEdit(!edit)}><Pencil size={16} />{edit ? 'Fine' : 'Modifica quantità'}</Button></div>
          <ul className="divide-y divide-stone-line">{meal.ings.map(([f, g]) => { const alt = swaps(f, g, settings.excludedFoods); return <li key={f} className="py-2.5">
            {edit ? <NumField label={`${FOOD[f].name}${FOOD[f].state ? ' (a crudo)' : ''}`} unit="g" integer value={g} min={1} max={1000} onChange={(n) => n && run(async () => { const old = await db.planOverrides.get(id); await save<PlanOverride>(db.planOverrides, { ...old, id, date: day.date, slot: meal.slot, optionId: o.id, grams: { ...old?.grams, [f]: n } }) })} />
              : <><div className="flex justify-between gap-3"><b className="font-semibold">{FOOD[f].name}</b><span className="text-right">{quantity(FOOD[f], g)}</span></div>
                <p className="text-sm text-muted">{f !== 'uova' && household(FOOD[f], g)}</p>
                {alt.length > 0 && <details className="text-sm"><summary className="min-h-8 py-1 font-semibold text-sage-700">Scambia con</summary><ul className="pb-1 text-muted">{alt.map((a) => <li key={a.food.id}>{a.food.name}: {quantity(a.food, a.g)}</li>)}</ul></details>}</>}</li> })}</ul></div>
        <div><h4 className="mb-1 font-bold">Preparazione</h4><p>{o.prep}</p>{o.note && <p className="mt-1 text-muted">{o.note}</p>}</div>
        <div><h4 className="mb-2 font-bold">Che fame hai?</h4><HungerChips id={id} patch={patch} /><p className="mt-2 text-sm text-muted">Le quantità sono un punto di partenza, non un limite.</p></div>
      </> : <Note>Con gli alimenti che hai escluso non resta nessuna proposta per questo pasto. <Link to="/impostazioni" className="font-semibold underline">Rivedi le esclusioni</Link></Note>}
      {meal.alternatives.length > 0 && <div><h4 className="mb-2 font-bold">{meal.source === 'mensa' ? 'Se preferisci portarlo da casa' : 'Alternative'}</h4><div className="space-y-2">{meal.alternatives.map((a) => <button key={a.id} type="button" onClick={() => patch({ optionId: a.id, grams: undefined }, 'Menu aggiornato')} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-stone-line px-3.5 py-2 text-left"><span>{a.name}</span><span className="shrink-0 text-sm font-semibold text-sage-700">Scegli</span></button>)}</div></div>}
      <Button variant="ghost" className="w-full" onClick={() => run(() => remove(db.planOverrides, id), 'Ripristinata la proposta dell’app')}>Torna alla proposta iniziale</Button>
    </Sheet>
  )
}
function HungerChips({ id, patch }: { id: string; patch: (p: Partial<PlanOverride>, m: string) => void }) {
  const ov = useOverride(id)
  return <Chips label="Fame" value={ov?.hunger ?? 'solita'} onChange={(v) => patch({ hunger: v === 'solita' ? undefined : v, grams: undefined }, 'Quantità adattate')} options={[['meno', 'Meno del solito'], ['solita', 'La solita'], ['più', 'Più del solito']]} />
}
const useOverride = (id: string) => useLiveQuery(() => db.planOverrides.get(id), [id])

export default function MenuSettimana() {
  const now = useNow(), profile = useProfile(), { run, confirm } = useUi()
  const [day, setDay] = useState(now.date), [open, setOpen] = useState<PlannedMeal['slot']>()
  const week = weekStart(day), plan = useWeekPlan(day), d = plan?.find((x) => x.date === day), settings = useSettings()
  const meal = d?.meals.find((m) => m.slot === open)
  const regen = async () => {
    if (!(await confirm({ title: 'Nuove proposte?', text: 'Cambiano i piatti suggeriti e si annullano le modifiche fatte a questa settimana. Il diario non cambia.', yes: 'Cambia' }))) return
    await run(async () => {
      const ids = await db.planOverrides.where('date').between(week, addDays(week, 6), true, true).primaryKeys()
      for (const id of ids) await remove(db.planOverrides, id)
      await patchSettings({ seedOffset: settings.seedOffset + 1 })
    }, 'Menu rinnovato')
  }
  return (
    <Page title="Menu settimanale" back action={<IconButton label="Nuove proposte" onClick={regen}><RefreshCw size={20} /></IconButton>}>
      <Stepper label={weekLabel(week)} onPrev={() => setDay(addDays(day, -7))} onNext={() => setDay(addDays(day, 7))} onReset={week !== weekStart(now.date) ? () => setDay(now.date) : undefined} resetLabel="Questa settimana" />
      <div role="group" aria-label="Giorno" className="grid grid-cols-7 gap-1">{weekDays(week).map((x) => { const s = plan?.find((p) => p.date === x)?.shift; return <button key={x} type="button" aria-pressed={x === day} aria-label={longDate(x)} onClick={() => setDay(x)} className={cx('flex min-h-15 flex-col items-center justify-center rounded-xl', x === day ? 'bg-sage-600 text-white' : 'border border-stone-line bg-white')}><span className="text-xs">{weekday(x)}</span><b>{Number(x.slice(8))}</b><span className="text-[10px]">{s ? { mattina: 'Matt.', pomeriggio: 'Pom.', riposo: 'Rip.', ferie: 'Ferie', personalizzato: 'Altro' }[s.kind] : ' '}</span></button> })}</div>
      {d && <><p className="font-semibold">{d.shift ? `Turno: ${SHIFT_LABEL[d.shift.kind].toLowerCase()}` : <>Nessun turno impostato: uso gli orari di riposo. <Link to="/turni" className="text-sage-700 underline">Imposta</Link></>}</p>
        {d.meals.map((m) => { const t = daySchedule(d.shift, settings.times).find((e) => e.slot === m.slot)!.time; return (
          <button key={m.slot} type="button" onClick={() => setOpen(m.slot)} className="card block w-full text-left">
            <span className="flex justify-between text-sm text-muted"><span className="font-bold">{SLOT_LABEL[m.slot]}{m.optional && ', facoltativo'}</span><span className="tabular-nums">{t}</span></span>
            <span className="mt-0.5 block text-lg font-bold">{m.source === 'mensa' ? 'In mensa' : m.option?.name ?? 'Nessuna proposta'}</span>
            <span className="mt-1 block text-[15px] text-muted">{m.source === 'mensa' ? 'Primo o zuppa, secondo, contorno' : m.ings.map(([f, g]) => (f === 'uova' ? quantity(FOOD[f], g) : `${FOOD[f].name} ${g} g${FOOD[f].state && FOOD[f].cooked ? ' a crudo' : ''}`)).join(', ')}</span>
            {m.alternatives[0] && <span className="mt-2 block text-sm">In alternativa: {m.alternatives[0].name.toLowerCase()}</span>}
          </button>) })}</>}
      <Note>Quantità {profile?.specialCare ? 'standard, senza riduzioni' : 'indicative'}. Se hai più fame, mangia di più: aggiungi pane, verdura o una porzione più grande.</Note>
      <Link to="/spesa" className="flex min-h-12 items-center justify-center rounded-xl bg-sage-100 font-semibold text-sage-800">Lista della spesa di questa settimana</Link>
      {d && meal && <MealDetail key={`${d.date}${meal.slot}`} day={d} meal={meal} onClose={() => setOpen(undefined)} />}
    </Page>
  )
}
