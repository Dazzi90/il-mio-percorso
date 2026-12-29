import { useLiveQuery } from 'dexie-react-hooks'
import { Droplets, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNow, useSettings } from '../hooks'
import { db, remove, save, uid } from '../lib/db'
import { addDays, hm, hoursBetween, longDate, nowTime, num, weekday, weekDays, weekLabel, weekStart } from '../lib/dates'
import type { Sleep } from '../lib/types'
import { dayTypeOf } from '../lib/schedule'
import { Button, Card, Empty, Field, IconButton, Meter, NumField, Page, Scale, Sheet, Stepper, useUi } from '../ui'

export function useAddWater() {
  const { run } = useUi()
  return (date: string, ml: number) => { const id = uid(); return run(() => save(db.hydration, { id, date, time: nowTime(), ml }), `+${ml} ml`, () => remove(db.hydration, id)) }
}
export function SleepForm({ date, old, onClose }: { date: string; old?: Sleep; onClose: () => void }) {
  const { run, toast } = useUi(), s = useSettings()
  const shift = useLiveQuery(() => db.shifts.get(date), [date])
  const [bed, setBed] = useState(old?.bed ?? ''), [wakeEdit, setWake] = useState(old?.wake), [q, setQ] = useState(old?.quality)
  const [d, setD] = useState(date)
  const wake = wakeEdit ?? s.times[dayTypeOf(shift)].wake
  const hours = bed && wake ? hoursBetween(bed, wake) : 0
  const go = async () => {
    if (!hours) return toast('Inserisci orari di addormentamento e risveglio diversi.')
    if (d !== date && (await db.sleep.get(d))) return toast('In quella data c’è già un sonno registrato: aprilo per modificarlo.')
    if (await run(async () => { if (old && d !== old.id) await remove(db.sleep, old.id); await save(db.sleep, { id: d, date: d, bed, wake, hours, quality: q }) }, 'Sonno salvato')) onClose()
  }
  return <Sheet title="Sonno" onClose={onClose} footer={<>{old && <Button variant="danger" onClick={async () => { if (await run(() => remove(db.sleep, old.id), 'Eliminato', () => save(db.sleep, old))) onClose() }}>Elimina</Button>}<Button onClick={go}>Salva</Button></>}>
    <Field type="date" label="Giorno del risveglio" value={d} onChange={(e) => e.target.value && setD(e.target.value)} />
    <div className="grid grid-cols-2 gap-3"><Field type="time" label="Addormentamento" value={bed} onChange={(e) => setBed(e.target.value)} /><Field type="time" label="Risveglio" value={wake} onChange={(e) => setWake(e.target.value)} /></div>
    <p className="text-lg">Ore dormite: <b>{hours ? hm(hours) : '–'}</b></p>
    <Scale label="Qualità" value={q} onChange={setQ} low="Pessima" high="Ottima" />
  </Sheet>
}
export default function SonnoAcqua() {
  const now = useNow(), settings = useSettings(), add = useAddWater(), { run } = useUi()
  const [day, setDay] = useState(now.date), [form, setForm] = useState(false), [ml, setMl] = useState<number>()
  const start = weekStart(day)
  const sleep = useLiveQuery(() => db.sleep.where('date').between(start, addDays(start, 6), true, true).toArray(), [start]) ?? []
  const water = useLiveQuery(() => db.hydration.where('date').between(start, addDays(start, 6), true, true).toArray(), [start]) ?? []
  const s = sleep.find((x) => x.date === day), w = water.filter((x) => x.date === day).sort((a, b) => a.time.localeCompare(b.time))
  const tot = w.reduce((n, x) => n + x.ml, 0)
  const sum = (d: string) => water.filter((x) => x.date === d).reduce((n, x) => n + x.ml, 0)
  const wDays = weekDays(start).filter((d) => sum(d) > 0)
  return (
    <Page title="Sonno e acqua" back>
      <Stepper label={day === now.date ? 'Oggi' : longDate(day)} onPrev={() => setDay(addDays(day, -1))} onNext={() => day < now.date && setDay(addDays(day, 1))} onReset={day !== now.date ? () => setDay(now.date) : undefined} resetLabel="Torna a oggi" />
      <Card title="Sonno" action={s && <IconButton label="Modifica sonno" onClick={() => setForm(true)}><Pencil size={18} /></IconButton>}>
        {s ? <p><b className="text-2xl">{hm(s.hours)}</b> <span className="text-muted">dalle {s.bed} alle {s.wake}{s.quality ? `, qualità ${s.quality} su 5` : ''}</span></p> : <Button variant="soft" className="w-full" onClick={() => setForm(true)}>Registra il sonno</Button>}
      </Card>
      <Card title="Acqua">
        <p className="mb-2"><b className="text-2xl">{num(tot / 1000, 2)} l</b> <span className="text-muted">riferimento {num(settings.waterTargetMl / 1000, 1)} l</span></p>
        <Meter value={tot / settings.waterTargetMl} label="Acqua bevuta" />
        <div className="mt-4 grid grid-cols-3 gap-2">{[200, 330, 500].map((n) => <Button key={n} variant="soft" className="px-2" onClick={() => add(day, n)}><Droplets size={17} />{n} ml</Button>)}</div>
        <div className="mt-3 flex items-end gap-2"><NumField className="flex-1" label="Altra quantità" unit="ml" integer value={ml} onChange={setMl} min={10} max={3000} /><Button variant="soft" disabled={!ml} onClick={async () => { if (await add(day, ml!)) setMl(undefined) }}>Aggiungi</Button></div>
        {w.length > 0 && <ul className="mt-3 divide-y divide-stone-line">{w.map((x) => <li key={x.id} className="flex items-center justify-between"><span><span className="tabular-nums text-muted">{x.time}</span> {x.ml} ml</span><IconButton label={`Elimina ${x.ml} ml delle ${x.time}`} onClick={() => run(() => remove(db.hydration, x.id), 'Eliminato', () => save(db.hydration, x))}><Trash2 size={17} /></IconButton></li>)}</ul>}
      </Card>
      <Card title={`Settimana ${weekLabel(start)}`}>
        {sleep.length || wDays.length ? <><table className="w-full text-left"><thead><tr className="text-sm text-muted"><th className="py-1 font-semibold">Giorno</th><th className="font-semibold">Sonno</th><th className="font-semibold">Qualità</th><th className="text-right font-semibold">Acqua</th></tr></thead>
          <tbody>{weekDays(start).map((d) => { const x = sleep.find((k) => k.date === d); return <tr key={d} className="border-t border-stone-line"><td className="py-2">{weekday(d)}</td><td>{x ? hm(x.hours) : '–'}</td><td>{x?.quality ? `${x.quality}/5` : '–'}</td><td className="text-right">{sum(d) ? `${num(sum(d) / 1000, 1)} l` : '–'}</td></tr> })}</tbody></table>
          <p className="mt-3 text-sm text-muted">{sleep.length > 0 && `Sonno medio ${hm(sleep.reduce((n, x) => n + x.hours, 0) / sleep.length)} su ${sleep.length} ${sleep.length === 1 ? 'notte' : 'notti'}. `}{wDays.length > 0 && `Acqua media ${num(wDays.reduce((n, d) => n + sum(d), 0) / wDays.length / 1000, 1)} l su ${wDays.length} ${wDays.length === 1 ? 'giorno' : 'giorni'}.`}</p></>
          : <Empty>Nessun dato in questa settimana.</Empty>}
      </Card>
      {form && <SleepForm date={day} old={s} onClose={() => setForm(false)} />}
    </Page>
  )
}
