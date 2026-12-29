import { useState } from 'react'
import { Link } from 'react-router-dom'
import { db, HABITS, save } from '../lib/db'
import { today } from '../lib/dates'
import type { Activity, Goal, Profile, Sex } from '../lib/types'
import { Area, Button, Check, Chips, Field, Note, NumField, Select, useUi } from '../ui'

export const SEX: [Sex, string][] = [['f', 'Femmina'], ['m', 'Maschio'], ['nd', 'Preferisco non dirlo']]
export const WORK: [Activity, string][] = [['seduto', 'Seduto quasi sempre'], ['misto', 'Un po’ seduto, un po’ in piedi'], ['in piedi', 'In piedi e camminando'], ['pesante', 'Fisicamente pesante']]
export const TASTE: [Profile['taste'], string][] = [['salato', 'Salato'], ['dolce', 'Dolce'], ['indifferente', 'Indifferente']]
export const CARE_TEXT = 'Gravidanza, allattamento, diabete o altre patologie, farmaci regolari, disturbi alimentari presenti o passati'

export default function Setup() {
  const { run } = useUi()
  const year = new Date().getFullYear()
  const [name, setName] = useState('')
  const [sex, setSex] = useState<Sex>()
  const [birthYear, setYear] = useState<number>()
  const [heightCm, setH] = useState<number>()
  const [kg, setKg] = useState<number>()
  const [target, setTarget] = useState<number>()
  const [activity, setAct] = useState<Activity>('in piedi')
  const [taste, setTaste] = useState<Profile['taste']>('salato')
  const [care, setCare] = useState(false)
  const [conditions, setCond] = useState('')

  const go = () => run(async () => {
    const d = today()
    await db.transaction('rw', db.tables, async () => {
      if (kg) await save(db.weights, { id: d, date: d, kg })
      if (kg && target) await save<Goal>(db.goals, { id: 'current', type: target < kg ? 'dimagrimento' : 'mantenimento', startWeight: kg, startDate: d, targetWeight: target, phase: 'preparazione', phaseStart: d })
      for (const t of HABITS) await save(db.templates, t)
      await save<Profile>(db.profile, { id: 'me', name: name.trim() || undefined, sex, birthYear, heightCm, activity, taste, specialCare: care, conditions: conditions.trim() || undefined, onboarded: true })
    })
    // Chiede al browser di non cancellare l'archivio quando lo spazio scarseggia.
    void navigator.storage?.persist?.()
  }, 'Tutto pronto')

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 pb-10 pt-8">
      <header className="space-y-2"><img src="./favicon.svg" alt="" className="size-14" />
        <h1 className="text-3xl font-bold tracking-tight">Il mio percorso</h1>
        <p className="text-muted">Inserisci i tuoi dati. Puoi cambiarli quando vuoi e restano solo su questo telefono.</p></header>
      <section className="card space-y-4">
        <Field label="Nome (facoltativo)" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
        <div><p className="mb-1 text-sm font-semibold">Sesso</p><Chips label="Sesso" value={sex} onChange={setSex} options={SEX} /></div>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Anno di nascita" value={birthYear} onChange={setYear} integer min={year - 100} max={year - 18} placeholder="es. 1986" />
          <NumField label="Altezza" unit="cm" value={heightCm} onChange={setH} min={120} max={220} />
        </div>
        <p className="text-sm text-muted">Sesso, anno e altezza servono solo a stimare le porzioni. Senza, l’app usa porzioni standard.</p>
      </section>
      <section className="card space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Peso di oggi" unit="kg" value={kg} onChange={setKg} min={35} max={250} />
          <NumField label="Peso desiderato" unit="kg" value={target} onChange={setTarget} min={35} max={250} />
        </div>
        <Select label="Il tuo lavoro" value={activity} onChange={setAct} options={WORK} />
        <div><p className="mb-1 text-sm font-semibold">Gusti</p><Chips label="Gusti" value={taste} onChange={setTaste} options={TASTE} /></div>
      </section>
      <section className="card space-y-3">
        <Check checked={care} onChange={setCare}><b>Una di queste situazioni mi riguarda</b><br /><span className="text-muted">{CARE_TEXT}.</span></Check>
        {care && <><Note>L’app non calcolerà calorie né ridurrà le porzioni: in questi casi il piano va deciso con il medico o un dietista. Tutto il resto funziona normalmente.</Note>
          <Area label="Note per te (facoltative)" value={conditions} onChange={(e) => setCond(e.target.value)} /></>}
      </section>
      <Button className="w-full" onClick={go} disabled={!kg}>Inizia</Button>
      <p className="text-center text-sm text-muted">Le indicazioni sono generali e non sostituiscono un professionista.<br /><Link to="/dati" className="font-semibold text-sage-700 underline">Ho già un backup da ripristinare</Link></p>
    </main>
  )
}
