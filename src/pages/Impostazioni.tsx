import { useEffect, useState } from 'react'
import { useProfile, useSettings } from '../hooks'
import { db, patchSettings, save } from '../lib/db'
import { FOODS } from '../lib/foods'
import { DEFAULT_TIMES } from '../lib/schedule'
import { SLOT_LABEL, SLOTS, type DayTimes, type DayType, type Profile } from '../lib/types'
import { Area, Button, Card, Check, Chips, cx, Field, Note, NumField, Page, Select, useUi } from '../ui'
import { CARE_TEXT, SEX, TASTE, WORK } from './Setup'

export default function Impostazioni() {
  const stored = useProfile(), s = useSettings(), { run } = useUi(), year = new Date().getFullYear()
  const [p, setP] = useState<Profile>(), [type, setType] = useState<DayType>('mattina')
  useEffect(() => { if (stored && !p) setP(stored) }, [stored, p])
  if (!p) return null
  const set = (x: Partial<Profile>) => setP({ ...p, ...x })
  const t = s.times[type]
  const time = (x: Partial<DayTimes>) => run(() => patchSettings({ times: { ...s.times, [type]: { ...t, ...x } } }))
  const T = ({ label, value, on }: { label: string; value: string; on: (v: string) => void }) => <Field type="time" label={label} defaultValue={value} key={`${type}${label}${value}`} onBlur={(e) => e.target.value && e.target.value !== value && on(e.target.value)} />
  return (
    <Page title="Profilo e impostazioni" back>
      <Card title="Profilo" className="space-y-4">
        <Field label="Nome (facoltativo)" value={p.name ?? ''} onChange={(e) => set({ name: e.target.value })} />
        <div><p className="mb-1 text-sm font-semibold">Sesso</p><Chips label="Sesso" value={p.sex} onChange={(sex) => set({ sex })} options={SEX} /></div>
        <div className="grid grid-cols-2 gap-3"><NumField label="Anno di nascita" integer value={p.birthYear} onChange={(birthYear) => set({ birthYear })} min={year - 100} max={year - 18} /><NumField label="Altezza" unit="cm" value={p.heightCm} onChange={(heightCm) => set({ heightCm })} min={120} max={220} /></div>
        <Select label="Il tuo lavoro" value={p.activity} onChange={(activity) => set({ activity })} options={WORK} />
        <div><p className="mb-1 text-sm font-semibold">Gusti</p><Chips label="Gusti" value={p.taste} onChange={(taste) => set({ taste })} options={TASTE} /></div>
        <Check checked={p.specialCare} onChange={(specialCare) => set({ specialCare })}><b>Una di queste situazioni mi riguarda</b><br /><span className="text-muted">{CARE_TEXT}. Disattiva stime e riduzioni.</span></Check>
        <Area label="Condizioni di salute o note (facoltative)" value={p.conditions ?? ''} onChange={(e) => set({ conditions: e.target.value })} />
        <Button className="w-full" onClick={() => run(() => save(db.profile, { ...p, name: p.name?.trim() || undefined }), 'Profilo salvato')}>Salva profilo</Button>
      </Card>
      <Card title="Porzioni del menu"><Chips label="Livello porzioni" value={s.portionLevel} onChange={(portionLevel) => run(() => patchSettings({ portionLevel }), 'Porzioni aggiornate')} options={[[-1, 'Più leggere'], [0, 'Standard'], [1, 'Più abbondanti']]} /><p className="mt-2 text-sm text-muted">Ogni passo vale circa il 10% su cereali e fonti proteiche.</p></Card>
      <Card title="Riferimenti giornalieri"><div className="grid grid-cols-2 gap-3"><NumField label="Acqua" unit="ml" integer value={s.waterTargetMl} min={500} max={6000} onChange={(n) => n && run(() => patchSettings({ waterTargetMl: n }))} /><NumField label="Passi" integer value={s.stepTarget} min={1000} max={50000} onChange={(n) => n && run(() => patchSettings({ stepTarget: n }))} /></div></Card>
      <Card title="Orari" className="space-y-3"><Chips label="Giornata" value={type} onChange={setType} options={[['mattina', 'Mattina'], ['pomeriggio', 'Pomeriggio'], ['riposo', 'Riposo']]} />
        <div className="grid grid-cols-2 gap-3">{T({ label: 'Sveglia', value: t.wake, on: (wake) => time({ wake }) })}{t.coffee && T({ label: 'Caffè', value: t.coffee, on: (coffee) => time({ coffee }) })}{SLOTS.map((k) => T({ label: SLOT_LABEL[k], value: t.meals[k], on: (v) => time({ meals: { ...t.meals, [k]: v } }) }))}{T({ label: 'A letto', value: t.sleep, on: (sleep) => time({ sleep }) })}</div>
        <Button small variant="ghost" onClick={() => run(() => patchSettings({ times: { ...s.times, [type]: DEFAULT_TIMES[type] } }), 'Orari ripristinati')}>Ripristina gli orari iniziali</Button></Card>
      <Card title="Mensa"><Check checked={s.canteenDinner} onChange={(canteenDinner) => run(() => patchSettings({ canteenDinner }))}>Nel turno di pomeriggio ceno in mensa</Check></Card>
      <Card title="Alimenti da escludere dal menu"><p className="mb-3 text-muted">Tocca quelli che non mangi. Le ricette che li contengono spariscono dalle proposte.</p>
        <div className="flex flex-wrap gap-2">{FOODS.map((f) => { const on = s.excludedFoods.includes(f.id); return <button key={f.id} type="button" aria-pressed={on} onClick={() => run(() => patchSettings({ excludedFoods: on ? s.excludedFoods.filter((x) => x !== f.id) : [...s.excludedFoods, f.id] }))} className={cx('min-h-10 rounded-full border px-3 text-sm', on ? 'border-sand-700 bg-sand-200 text-sand-700 line-through' : 'border-stone-300 bg-white')}>{f.name}</button> })}</div>
        <div className="mt-3"><Note>In caso di allergia, controlla sempre le etichette: l’app esclude gli ingredienti principali, non le tracce.</Note></div></Card>
    </Page>
  )
}
