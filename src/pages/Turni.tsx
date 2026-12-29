import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNow, useSettings } from '../hooks'
import { db, remove, save } from '../lib/db'
import { addDays, diffDays, fromIso, hm, iso, longDate, monthName, shortDate, weekday, weekDays, weekStart } from '../lib/dates'
import { dayTypeOf, daySchedule, restBetween, SHIFT_HOURS } from '../lib/schedule'
import { SHIFT_LABEL, type DayType, type Shift, type ShiftKind } from '../lib/types'
import { Button, Card, Chips, cx, Field, Note, Page, Select, Sheet, Stepper, useUi } from '../ui'

export const KINDS = Object.entries(SHIFT_LABEL) as [ShiftKind, string][]
const LOOK: Record<ShiftKind, [string, string]> = {
  mattina: ['Matt.', 'bg-sage-600 text-white'], pomeriggio: ['Pom.', 'bg-sage-200 text-sage-900'], riposo: ['Riposo', 'bg-sand-100 text-sand-700'],
  ferie: ['Ferie', 'bg-sand-200 text-sand-700'], personalizzato: ['Altro', 'bg-white text-sage-800 ring-1 ring-inset ring-sage-500'],
}
type Draft = { kind: ShiftKind; start: string; end: string; dayType: DayType | ''; note: string }
const toDraft = (s?: Shift): Draft => ({ kind: s?.kind ?? 'mattina', start: s?.start ?? '08:00', end: s?.end ?? '17:00', dayType: s?.dayType ?? '', note: s?.note ?? '' })
const toShift = (date: string, d: Draft): Omit<Shift, 'updatedAt'> => ({
  id: date, date, kind: d.kind, note: d.note.trim() || undefined,
  ...(d.kind === 'personalizzato' && { start: d.start, end: d.end, dayType: d.dayType || undefined }),
})
function DraftForm({ d, set }: { d: Draft; set: (d: Draft) => void }) {
  return <>
    <Chips label="Tipo di turno" value={d.kind} onChange={(kind) => set({ ...d, kind })} options={KINDS} />
    {(d.kind === 'mattina' || d.kind === 'pomeriggio') && <p className="text-muted">Dalle {SHIFT_HOURS[d.kind].start} alle {SHIFT_HOURS[d.kind].end}.</p>}
    {d.kind === 'personalizzato' && <>
      <div className="grid grid-cols-2 gap-3"><Field type="time" label="Inizio" value={d.start} onChange={(e) => e.target.value && set({ ...d, start: e.target.value })} /><Field type="time" label="Fine" value={d.end} onChange={(e) => e.target.value && set({ ...d, end: e.target.value })} /></div>
      <Select label="Orari dei pasti simili a" value={d.dayType || dayTypeOf({ id: '', date: '', updatedAt: 0, kind: 'personalizzato', start: d.start })} onChange={(dayType) => set({ ...d, dayType })} options={[['mattina', 'Turno mattina, con mensa a pranzo'], ['pomeriggio', 'Turno pomeriggio'], ['riposo', 'Giorno di riposo']]} />
    </>}
  </>
}

export default function Turni() {
  const now = useNow(), settings = useSettings(), { run, confirm, toast } = useUi()
  const [month, setMonth] = useState(now.date.slice(0, 8) + '01')
  const [day, setDay] = useState<string>()
  const [draft, setDraft] = useState<Draft>(toDraft())
  const [bulk, setBulk] = useState(false)
  const [from, setFrom] = useState(weekStart(now.date)), [to, setTo] = useState(addDays(weekStart(now.date), 4))
  const [wd, setWd] = useState([true, true, true, true, true, false, false])

  const first = weekStart(month)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i)).filter((_, i, a) => i < 35 || a[35].slice(0, 7) === month.slice(0, 7))
  const shifts = useLiveQuery(() => db.shifts.where('date').between(addDays(first, -1), addDays(first, 43)).toArray(), [first]) ?? []
  const of = (d: string) => shifts.find((s) => s.date === d)
  const move = (n: number) => { const d = fromIso(month); d.setMonth(d.getMonth() + n); setMonth(iso(d)) }
  const short = cells.filter((d) => d >= now.date && d.slice(0, 7) === month.slice(0, 7)).map((d) => ({ d, h: restBetween(of(d), of(addDays(d, 1))) })).filter((x) => x.h !== undefined && x.h < 11)

  const open = (d: string) => { setDraft(toDraft(of(d))); setDay(d) }
  const saveDay = async () => { if (await run(() => save(db.shifts, toShift(day!, draft)), 'Turno salvato')) setDay(undefined) }
  const applyBulk = async () => {
    const n = diffDays(from, to)
    if (n < 0) return toast('La data finale viene prima di quella iniziale.')
    if (n > 370) return toast('Scegli un periodo di al massimo un anno.')
    const list = Array.from({ length: n + 1 }, (_, i) => addDays(from, i)).filter((d) => wd[(fromIso(d).getDay() + 6) % 7])
    if (!list.length) return toast('Nessun giorno corrisponde: controlla i giorni della settimana.')
    const busy = (await db.shifts.bulkGet(list)).filter(Boolean).length
    if (busy && !(await confirm({ title: 'Sostituire i turni?', text: `${busy} ${busy === 1 ? 'giorno ha' : 'giorni hanno'} già un turno in questo periodo.`, yes: 'Sostituisci' }))) return
    if (await run(() => db.transaction('rw', db.shifts, db.deletions, async () => { for (const d of list) await save(db.shifts, toShift(d, draft)) }), `${list.length} turni inseriti`)) setBulk(false)
  }
  return (
    <Page title="Turni" back action={<Button small onClick={() => { setDraft(toDraft()); setBulk(true) }}>Più giorni</Button>}>
      <Stepper label={monthName(month)} onPrev={() => move(-1)} onNext={() => move(1)} />
      <div className="card p-2">
        <div className="mb-1 grid grid-cols-7 text-center text-xs font-semibold text-muted">{weekDays(first).map((d) => <span key={d}>{weekday(d)}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">{cells.map((d) => {
          const s = of(d), out = d.slice(0, 7) !== month.slice(0, 7)
          return <button key={d} type="button" onClick={() => open(d)} aria-label={`${longDate(d)}: ${s ? SHIFT_LABEL[s.kind] : 'nessun turno'}`}
            className={cx('flex h-14 flex-col items-center justify-center rounded-lg', s ? LOOK[s.kind][1] : 'bg-stone-50', out && 'opacity-40', d === now.date && 'outline-2 outline-offset-1 outline-sage-800')}>
            <span className="font-bold leading-none">{Number(d.slice(8))}</span><span className="mt-1 text-[11px] font-medium leading-none">{s ? LOOK[s.kind][0] : ''}</span></button>
        })}</div>
      </div>
      <p className="text-sm text-muted">Tocca un giorno per impostarlo. Orari dei pasti, menu e spesa si adattano da soli.</p>
      {short.length > 0 && <Note><b>Stacco sotto le 11 ore:</b> {short.map((x) => `${shortDate(x.d)} → ${shortDate(addDays(x.d, 1))} (${hm(x.h!)})`).join(', ')}. In quei giorni il sonno sarà corto: tieni pasti semplici e, se puoi, recupera con un riposo dopo il turno.</Note>}

      {day && <Sheet title={longDate(day)} onClose={() => setDay(undefined)} footer={<>{of(day) && <Button variant="danger" onClick={async () => { if (await run(() => remove(db.shifts, day), 'Turno rimosso')) setDay(undefined) }}>Rimuovi</Button>}<Button onClick={saveDay}>Salva</Button></>}>
        <DraftForm d={draft} set={setDraft} />
        <Field label="Nota (facoltativa)" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
        <Card title="Orari suggeriti"><ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">{daySchedule({ ...toShift(day, draft), updatedAt: 0 }, settings.times).map((e) => <li key={e.label} className="flex justify-between gap-2"><span>{e.label}</span><span className="tabular-nums text-muted">{e.time}</span></li>)}</ul></Card>
      </Sheet>}
      {bulk && <Sheet title="Imposta più giorni" onClose={() => setBulk(false)} footer={<Button onClick={applyBulk}>Applica</Button>}>
        <DraftForm d={draft} set={setDraft} />
        <div className="grid grid-cols-2 gap-3"><Field type="date" label="Dal" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /><Field type="date" label="Al" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></div>
        <div role="group" aria-label="Giorni della settimana" className="grid grid-cols-7 gap-1">{weekDays(first).map((d, i) => <button key={d} type="button" aria-pressed={wd[i]} onClick={() => setWd(wd.map((x, j) => (j === i ? !x : x)))} className={cx('min-h-11 rounded-lg text-sm font-semibold', wd[i] ? 'bg-sage-600 text-white' : 'bg-stone-100')}>{weekday(d)}</button>)}</div>
      </Sheet>}
    </Page>
  )
}
