import { useLiveQuery } from 'dexie-react-hooks'
import { FileUp, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useNow, useSettings } from '../hooks'
import { db, remove, save, uid } from '../lib/db'
import { addDays, hm, longDate, num, shortDate, weekday, weekDays, weekLabel, weekStart } from '../lib/dates'
import { compareDay, importCsv, importJson, type Parsed } from '../lib/importers'
import type { ActivityDay, Workout } from '../lib/types'
import { Button, Card, Check, Field, IconButton, Meter, Note, NumField, Page, Select, Sheet, Stepper, useUi } from '../ui'

export function ActivityForm({ date, onClose }: { date: string; onClose: () => void }) {
  const old = useLiveQuery(async () => (await db.activities.get(date)) ?? null, [date])
  return old === undefined ? null : <ActivityInner key={date} date={date} old={old ?? undefined} onClose={onClose} />
}
function ActivityInner({ date, old, onClose }: { date: string; old?: ActivityDay; onClose: () => void }) {
  const { run, toast } = useUi()
  const [a, setA] = useState<Partial<ActivityDay>>(old ?? {})
  const go = async () => {
    if ([a.steps, a.distanceKm, a.activeKcal, a.minutes].every((x) => x === undefined)) return toast('Inserisci almeno un dato.')
    if (await run(() => save<ActivityDay>(db.activities, { ...a, id: date, date, source: 'manuale' }), 'Attività salvata')) onClose()
  }
  return <Sheet title={`Attività, ${longDate(date).toLowerCase()}`} onClose={onClose} footer={<>{old && <Button variant="danger" onClick={async () => { if (await run(() => remove(db.activities, date), 'Eliminata', () => save(db.activities, old))) onClose() }}>Elimina</Button>}<Button onClick={go}>Salva</Button></>}>
    <NumField label="Passi" integer value={a.steps} onChange={(steps) => setA({ ...a, steps })} max={150000} hint="Li trovi nella schermata iniziale di Huawei Health" />
    <div className="grid grid-cols-2 gap-3"><NumField label="Distanza" unit="km" value={a.distanceKm} onChange={(distanceKm) => setA({ ...a, distanceKm })} max={300} /><NumField label="Attività" unit="min" integer value={a.minutes} onChange={(minutes) => setA({ ...a, minutes })} max={1440} /></div>
    <NumField label="Calorie attive (se disponibili)" unit="kcal" integer value={a.activeKcal} onChange={(activeKcal) => setA({ ...a, activeKcal })} max={10000} hint="Le calorie dell’orologio sono stime: l’app le conserva ma non le usa per aumentare o ridurre il cibo." />
  </Sheet>
}
const TYPES = ['Camminata', 'Corsa', 'Bici', 'Cyclette', 'Nuoto', 'Palestra', 'Yoga o stretching', 'Trekking', 'Altro']
function WorkoutForm({ old, date, onClose }: { old?: Workout; date: string; onClose: () => void }) {
  const { run, toast } = useUi()
  const [w, setW] = useState<Omit<Workout, 'updatedAt'>>(old ?? { id: uid(), date, type: 'Camminata', source: 'manuale' })
  return <Sheet title={old ? 'Modifica allenamento' : 'Nuovo allenamento'} onClose={onClose} footer={<>{old && <Button variant="danger" onClick={async () => { if (await run(() => remove(db.workouts, old.id), 'Eliminato', () => save(db.workouts, old))) onClose() }}>Elimina</Button>}<Button onClick={async () => { if (!w.minutes && !w.distanceKm) return toast('Inserisci durata o distanza.'); if (await run(() => save(db.workouts, w), 'Allenamento salvato')) onClose() }}>Salva</Button></>}>
    <Select label="Tipo" value={w.type} onChange={(type) => setW({ ...w, type })} options={[...new Set([...TYPES, w.type])].map((t) => [t, t])} />
    <Field type="date" label="Data" value={w.date} onChange={(e) => e.target.value && setW({ ...w, date: e.target.value })} />
    <div className="grid grid-cols-2 gap-3"><NumField label="Durata" unit="min" integer value={w.minutes} onChange={(minutes) => setW({ ...w, minutes })} max={1440} /><NumField label="Distanza" unit="km" value={w.distanceKm} onChange={(distanceKm) => setW({ ...w, distanceKm })} max={500} /></div>
    <NumField label="Calorie (se disponibili)" unit="kcal" integer value={w.kcal} onChange={(kcal) => setW({ ...w, kcal })} max={10000} />
  </Sheet>
}

type Preview = Parsed & { file: string; kind: 'csv' | 'json'; old: Map<string, ActivityDay>; oldW: Set<string>; oldS: Set<string> }
export default function Attivita() {
  const now = useNow(), settings = useSettings(), { run, toast } = useUi()
  const [day, setDay] = useState(now.date), [form, setForm] = useState<string>(), [wk, setWk] = useState<{ old?: Workout }>()
  const [pv, setPv] = useState<Preview>(), [over, setOver] = useState(false)
  const week = weekStart(day), end = addDays(week, 6)
  const acts = useLiveQuery(() => db.activities.where('date').between(week, end, true, true).toArray(), [week]) ?? []
  const works = useLiveQuery(() => db.workouts.where('date').between(week, end, true, true).toArray(), [week]) ?? []
  const steps = acts.filter((a) => a.steps !== undefined), avg = steps.length ? steps.reduce((n, a) => n + a.steps!, 0) / steps.length : 0

  const load = async (f?: File) => {
    if (!f) return
    try {
      if (f.size > 150 * 1048576) throw new Error('File troppo grande (oltre 150 MB).')
      const text = await f.text(), kind = /^\uFEFF?\s*[[{]/.test(text) ? 'json' as const : 'csv' as const
      if (/^PK/.test(text)) throw new Error('È un archivio ZIP: estrailo prima e scegli i singoli file.')
      if (/\.xlsx?$/i.test(f.name)) throw new Error('I file Excel non si leggono direttamente: aprilo, scegli il foglio e salvalo come CSV.')
      const r = kind === 'json' ? importJson(text) : importCsv(text)
      const [o, w, s] = await Promise.all([db.activities.bulkGet(r.days.map((d) => d.date)), db.workouts.bulkGet(r.workouts.map((x) => x.id)), db.sleep.bulkGet(r.sleep.map((x) => x.id))])
      setOver(false)
      setPv({ ...r, file: f.name, kind, old: new Map(o.filter((x) => !!x).map((x) => [x.date, x])), oldW: new Set(w.filter((x) => !!x).map((x) => x.id)), oldS: new Set(s.filter((x) => !!x).map((x) => x.id)) })
    } catch (e) { toast((e as Error).message) }
  }
  const st = pv?.days.map((d) => ({ d, s: compareDay(d, pv.old.get(d.date)) })) ?? []
  const n = (k: string) => st.filter((x) => x.s === k).length
  const newW = pv?.workouts.filter((w) => !pv.oldW.has(w.id)) ?? [], newS = pv?.sleep.filter((s) => over || !pv.oldS.has(s.id)) ?? []
  const toSave = st.filter((x) => x.s === 'nuovo' || (x.s === 'diverso' && over)), total = toSave.length + newW.length + newS.length
  const same = n('identico') + (pv?.duplicates ?? 0) + (pv ? pv.workouts.length - newW.length : 0)
  const commit = async () => {
    if (await run(() => db.transaction('rw', [db.activities, db.workouts, db.sleep, db.deletions], async () => {
      for (const { d } of toSave) {
        const clean = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined))
        await save<ActivityDay>(db.activities, { ...pv!.old.get(d.date), ...clean, id: d.date, date: d.date, source: pv!.kind })
      }
      for (const w of newW) await save(db.workouts, w)
      for (const s of newS) await save(db.sleep, { ...s, quality: (await db.sleep.get(s.id))?.quality })
    }), `${total} ${total === 1 ? 'dato importato' : 'dati importati'}`)) { const d = toSave[0]?.d.date ?? newW[0]?.date; if (d) setDay(d); setPv(undefined) }
  }
  return (
    <Page title="Attività" action={<Button small onClick={() => setForm(day)}><Plus size={18} />Inserisci</Button>}>
      <Stepper label={weekLabel(week)} onPrev={() => setDay(addDays(day, -7))} onNext={() => setDay(addDays(day, 7))} onReset={week !== weekStart(now.date) ? () => setDay(now.date) : undefined} resetLabel="Questa settimana" />
      <Card title="Passi" action={avg > 0 && <span className="text-sm text-muted">media {num(avg)}</span>}>
        <ul>{weekDays(week).map((d) => { const a = acts.find((x) => x.date === d); return <li key={d}><button type="button" onClick={() => setForm(d)} aria-label={`Modifica attività di ${longDate(d)}`} className="grid min-h-12 w-full grid-cols-[3.2rem_1fr_4rem_1.25rem] items-center gap-2 text-left">
          <span className={d === now.date ? 'font-bold' : ''}>{weekday(d)} {Number(d.slice(8))}</span>{a?.steps !== undefined ? <Meter value={a.steps / settings.stepTarget} label={`Passi di ${longDate(d)}`} /> : <span className="text-sm text-muted">{a ? 'altri dati' : 'non inserito'}</span>}
          <span className="text-right font-semibold tabular-nums">{a?.steps !== undefined ? num(a.steps) : ''}</span><Pencil size={15} className="text-stone-400" /></button>
          {a && (a.distanceKm || a.minutes || a.activeKcal) ? <p className="-mt-1 pb-2 pl-[3.7rem] text-sm text-muted">{[a.distanceKm && `${num(a.distanceKm, 1)} km`, a.minutes && `${a.minutes} min`, a.activeKcal && `${num(a.activeKcal)} kcal attive (stima)`].filter(Boolean).join(', ')}</p> : null}</li> })}</ul>
      </Card>
      <Card title="Allenamenti" action={<IconButton label="Aggiungi allenamento" className="-my-2 -mr-2" onClick={() => setWk({})}><Plus size={20} /></IconButton>}>
        {works.length ? <ul className="divide-y divide-stone-line">{works.sort((a, b) => a.date.localeCompare(b.date)).map((w) => <li key={w.id}><button type="button" className="flex min-h-12 w-full items-center justify-between text-left" onClick={() => setWk({ old: w })}><span><b className="font-semibold">{w.type}</b> <span className="text-sm text-muted">{shortDate(w.date)}</span></span><span className="text-muted">{[w.minutes && hm(w.minutes / 60), w.distanceKm && `${num(w.distanceKm, 1)} km`].filter(Boolean).join(', ')}</span></button></li>)}</ul> : <p className="text-muted">Nessun allenamento in questa settimana.</p>}
      </Card>
      <Card title="Importa da file">
        <p className="mb-3 text-muted">Huawei Health non permette a un’app web di leggere i dati da sola. Puoi importare un CSV o i file JSON che Huawei ti consegna su richiesta. <Link to="/guida" className="font-semibold text-sage-700 underline">Come ottenerli</Link></p>
        <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-sage-100 font-semibold text-sage-800 focus-within:outline-2"><FileUp size={19} />Scegli file CSV o JSON<input type="file" accept=".csv,.json,.txt,text/csv,application/json" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} /></label>
      </Card>
      {form && <ActivityForm date={form} onClose={() => setForm(undefined)} />}
      {wk && <WorkoutForm old={wk.old} date={day > now.date ? now.date : day} onClose={() => setWk(undefined)} />}
      {pv && <Sheet title="Controlla prima di importare" onClose={() => setPv(undefined)} footer={<Button disabled={!total} onClick={commit}>{total ? `Importa ${total}` : 'Niente di nuovo'}</Button>}>
        <p className="break-words text-muted">{pv.file}</p>
        <ul className="space-y-1"><li><b>{n('nuovo')}</b> giornate nuove{newW.length > 0 && <>, <b>{newW.length}</b> allenamenti</>}{pv.sleep.length > 0 && <>, <b>{pv.sleep.length}</b> notti di sonno</>}</li><li><b>{same}</b> duplicati ignorati</li>{n('diverso') > 0 && <li><b>{n('diverso')}</b> giornate già presenti con valori diversi</li>}</ul>
        {(n('diverso') > 0 || pv.oldS.size > 0) && <Check checked={over} onChange={setOver}>Sostituisci i valori già presenti con quelli del file</Check>}
        {pv.warnings.map((w) => <Note key={w}>{w}</Note>)}
        {st.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-muted"><th className="py-1">Data</th><th>Passi</th><th>km</th><th>min</th><th>Stato</th></tr></thead><tbody>{st.slice(0, 60).map(({ d, s }) => <tr key={d.date} className="border-t border-stone-line"><td className="py-1.5">{shortDate(d.date)}</td><td>{d.steps !== undefined ? num(d.steps) : '–'}</td><td>{d.distanceKm !== undefined ? num(d.distanceKm, 1) : '–'}</td><td>{d.minutes ?? '–'}</td><td>{s}</td></tr>)}</tbody></table>{st.length > 60 && <p className="mt-1 text-sm text-muted">e altre {st.length - 60}</p>}</div>}
      </Sheet>}
    </Page>
  )
}
