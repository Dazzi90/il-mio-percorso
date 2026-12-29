import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Droplets, Footprints, Moon, Scale } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useGoal, useNow, useProfile, useSettings, useWeekPlan, useWeights } from '../hooks'
import { db, save } from '../lib/db'
import { addDays, diffDays, hm, longDate, num, shortDate, toMin } from '../lib/dates'
import { FOOD, quantity } from '../lib/foods'
import { progress } from '../lib/goal'
import { daySchedule, nextMeal, shiftHours } from '../lib/schedule'
import { SHIFT_LABEL, SLOT_LABEL, type Slot } from '../lib/types'
import { Button, Card, cx, Meter, Note, useUi } from '../ui'
import { ActivityForm } from './Attivita'
import { MealDetail } from './MenuSettimana'
import { SleepForm, useAddWater } from './SonnoAcqua'
import { KINDS } from './Turni'
import { WeightForm } from './WeightForm'

const Tile = ({ icon, label, value, note, children, onClick }: { icon: ReactNode; label: string; value: string; note?: string; children?: ReactNode; onClick: () => void }) => (
  <div className="card flex flex-col p-0"><button type="button" onClick={onClick} className="flex flex-1 flex-col items-start justify-start rounded-2xl p-4 text-left"><span className="flex items-center gap-1.5 text-sm font-semibold text-muted">{icon}{label}</span><b className="mt-1 block text-2xl">{value}</b>{note && <span className="text-sm text-muted">{note}</span>}</button>{children}</div>
)
export default function Home() {
  const nav = useNavigate(), now = useNow(), profile = useProfile(), goal = useGoal(), settings = useSettings(), weights = useWeights(), { run } = useUi(), addWater = useAddWater()
  const [sheet, setSheet] = useState<'peso' | 'passi' | 'sonno'>(), [detail, setDetail] = useState<{ date: string; slot: Slot }>()
  const d = now.date, tomorrow = addDays(d, 1)
  const data = useLiveQuery(async () => {
    const [shift, next, meals, act, sleep, water, dishes] = await Promise.all([db.shifts.get(d), db.shifts.get(tomorrow), db.meals.where('date').equals(d).toArray(), db.activities.get(d), db.sleep.get(d), db.hydration.where('date').equals(d).toArray(), db.canteenDishes.where('date').equals(d).toArray()])
    return { shift, next, meals, act, sleep, dishes, ml: water.reduce((n, x) => n + x.ml, 0) }
  }, [d, tomorrow])
  const plan = useWeekPlan(d), planTomorrow = useWeekPlan(tomorrow)
  const count = useLiveQuery(() => db.meals.count()) ?? 0
  if (!data || !plan || !weights || !profile) return null
  const events = daySchedule(data.shift, settings.times), today = plan.find((x) => x.date === d)!
  const todayNext = nextMeal(events, now.time, data.meals)
  const evTomorrow = daySchedule(data.next, settings.times)
  const next = todayNext ?? evTomorrow.find((e) => e.slot === 'colazione')!
  const nextDay = todayNext ? today : planTomorrow?.find((x) => x.date === tomorrow)
  const meal = nextDay?.meals.find((m) => m.slot === next.slot)
  const hours = shiftHours(data.shift), last = weights.at(-1), wake = toMin(events[0].time)
  const pos = (t: string) => (toMin(t) - wake + 1440) % 1440
  // Prima della sveglia la giornata non è ancora cominciata.
  const elapsed = toMin(now.time) < wake ? -1 : pos(now.time)
  const p = goal && last && goal.type === 'dimagrimento' ? progress(goal, last.kg) : undefined
  const main = ['colazione', 'pranzo', 'cena'] as Slot[], done = main.filter((s) => data.meals.some((m) => m.slot === s))
  const menuToday = data.dishes.filter((x) => x.meal === 'pranzo')
  const backupDue = count >= 5 && (!settings.lastBackup || Date.now() - settings.lastBackup > 14 * 864e5)
  const opened = detail && [...plan, ...(planTomorrow ?? [])].find((x) => x.date === detail.date)

  return (
    <div className="space-y-4">
      <header><h1 className="text-2xl font-bold tracking-tight">{profile.name ? `Ciao ${profile.name}` : 'Oggi'}</h1><p className="text-muted">{longDate(d)}</p></header>

      {data.shift ? <Link to="/turni" className="flex min-h-12 items-center justify-between rounded-2xl bg-sage-100 px-4 py-2.5 text-sage-900"><span><b>{SHIFT_LABEL[data.shift.kind]}</b>{hours && `, ${hours.start}–${hours.end}`}</span><ArrowRight size={18} /></Link>
        : <Card title="Che turno fai oggi?"><div className="flex flex-wrap gap-2">{KINDS.filter(([k]) => k !== 'personalizzato').map(([k, l]) => <Button key={k} small variant="soft" className="min-h-11" onClick={() => run(() => save(db.shifts, { id: d, date: d, kind: k }), 'Turno salvato')}>{l}</Button>)}<Link to="/turni" className="grid min-h-11 place-items-center px-3 text-sm font-semibold text-sage-700 underline">Calendario</Link></div></Card>}

      <section className="rounded-3xl bg-sage-700 p-5 text-white">
        <p className="flex justify-between text-sage-100"><span>{todayNext ? 'Prossimo pasto' : 'Per oggi è tutto. Domani'}</span><span className="tabular-nums">{next.time}</span></p>
        <h2 className="mt-1 text-2xl font-bold">{SLOT_LABEL[next.slot!]}{meal?.source === 'mensa' && ' in mensa'}</h2>
        {meal?.source === 'mensa' ? <p className="mt-2 text-sage-50">{menuToday.length && todayNext ? menuToday.map((x) => x.name).join(', ') : 'Primo o zuppa, secondo, contorno. Inserisci il menu per vedere i piatti qui.'}</p>
          : meal?.option && <><p className="mt-1 text-lg">{meal.option.name}</p><ul className="mt-2 space-y-0.5 text-sage-50">{meal.ings.map(([f, g]) => <li key={f} className="flex justify-between gap-3"><span>{FOOD[f].name}</span><span className="shrink-0">{f === 'uova' ? quantity(FOOD[f], g) : `${g} g${FOOD[f].state && FOOD[f].cooked ? ' a crudo' : ''}`}</span></li>)}</ul></>}
        <div className="mt-4 flex flex-wrap gap-2">{meal?.source === 'mensa' ? <Link to="/mensa" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 font-semibold text-sage-800">Apri la mensa</Link>
          : meal && <Button variant="light" className="min-h-11" onClick={() => setDetail({ date: nextDay!.date, slot: next.slot! })}>Dettagli e alternative</Button>}</div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Tile icon={<Droplets size={16} />} label="Acqua" value={`${num(data.ml / 1000, 2)} l`} note={`di ${num(settings.waterTargetMl / 1000, 1)} l`} onClick={() => nav('/sonno-acqua')}><div className="flex gap-2 px-3 pb-3">{[200, 500].map((n) => <Button key={n} small variant="soft" className="flex-1 px-1" aria-label={`Aggiungi ${n} ml di acqua`} onClick={() => addWater(d, n)}>+{n}</Button>)}</div></Tile>
        <Tile icon={<Footprints size={16} />} label="Passi" value={data.act?.steps !== undefined ? num(data.act.steps) : '–'} note={data.act?.steps !== undefined ? `riferimento ${num(settings.stepTarget)}` : 'Tocca per inserirli'} onClick={() => setSheet('passi')} />
        <Tile icon={<Moon size={16} />} label="Sonno" value={data.sleep ? hm(data.sleep.hours) : '–'} note={data.sleep ? `${data.sleep.bed}–${data.sleep.wake}` : 'Tocca per registrarlo'} onClick={() => setSheet('sonno')} />
        <Tile icon={<Scale size={16} />} label="Peso" value={last ? `${num(last.kg, 1)} kg` : '–'} note={last ? (diffDays(last.date, d) >= 7 ? 'È ora della pesata settimanale' : `del ${shortDate(last.date)}`) : 'Tocca per inserirlo'} onClick={() => setSheet('peso')} />
      </div>

      {goal && last && <Link to="/obiettivo" className="card block"><span className="flex justify-between"><b>Obiettivo {num(goal.targetWeight, 1)} kg</b><span className="text-muted">{goal.type === 'mantenimento' ? 'Mantenimento' : last.kg > goal.targetWeight ? `mancano ${num(last.kg - goal.targetWeight, 1)} kg` : 'raggiunto'}</span></span>
        {p !== undefined && <span className="mt-3 block"><Meter value={p} label="Progresso verso l’obiettivo" /></span>}
        <span className="mt-2 block text-sm text-muted">Fase: {goal.phase === 'dimagrimento' ? 'dimagrimento graduale' : goal.phase}{goal.phase === 'preparazione' && diffDays(goal.phaseStart, d) >= 14 && '. Sono passate due settimane: se il diario ti rappresenta, puoi passare alla fase 2'}</span></Link>}

      <Card title="Il percorso di oggi" action={<span className="text-sm text-muted">{done.length} di 3 pasti principali</span>}>
        <ol>{events.filter((e) => e.slot !== 'serale').map((e, i, a) => {
          const passed = pos(e.time) <= elapsed, logged = e.slot && data.meals.some((m) => m.slot === e.slot)
          return <li key={e.label} className="relative flex min-h-10 gap-3">
            {i < a.length - 1 && <span className={cx('absolute bottom-0 left-[3.8125rem] top-3 w-0.5', passed && pos(a[i + 1].time) <= elapsed ? 'bg-sage-500' : 'bg-stone-200')} />}
            <span className="w-11 shrink-0 text-sm leading-6 tabular-nums text-muted">{e.time}</span>
            <span className={cx('relative z-1 mt-1.5 size-3 shrink-0 rounded-full border-2', logged ? 'border-sage-600 bg-sage-600' : passed ? 'border-sage-500 bg-white' : 'border-stone-300 bg-white')} />
            {e.slot ? <button type="button" className="min-h-10 flex-1 pb-4 text-left leading-6" onClick={() => setDetail({ date: d, slot: e.slot! })}><span className="font-semibold">{e.label}</span> <span className="text-sm text-muted">{logged ? 'nel diario' : today.meals.find((m) => m.slot === e.slot)?.source === 'mensa' ? 'in mensa' : today.meals.find((m) => m.slot === e.slot)?.option?.name}</span></button>
              : <span className={cx('leading-6', e.kind === 'lavoro' && 'text-sand-700')}>{e.label}</span>}</li>
        })}</ol>
        <Link to="/diario" className="mt-1 flex min-h-11 items-center justify-center rounded-xl bg-sage-100 font-semibold text-sage-800">Apri il diario</Link>
      </Card>
      {backupDue && <Note>{settings.lastBackup ? 'L’ultimo backup ha più di due settimane.' : 'Non hai ancora fatto un backup.'} I dati stanno solo su questo telefono: se lo perdi, si perdono. <Link to="/dati" className="font-semibold underline">Salva una copia</Link></Note>}

      {sheet === 'peso' && <WeightForm onClose={() => setSheet(undefined)} />}
      {sheet === 'passi' && <ActivityForm date={d} onClose={() => setSheet(undefined)} />}
      {sheet === 'sonno' && <SleepForm date={d} old={data.sleep} onClose={() => setSheet(undefined)} />}
      {detail && opened && <MealDetail day={opened} meal={opened.meals.find((m) => m.slot === detail.slot)!} onClose={() => setDetail(undefined)} />}
    </div>
  )
}
