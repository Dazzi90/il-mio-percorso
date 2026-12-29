import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useEnergy, useGoal, useNow, useProfile, useWeights } from '../hooks'
import { db, save } from '../lib/db'
import { diffDays, fullDate, num } from '../lib/dates'
import { evaluateGoal, missingForEnergy, progress, round1 } from '../lib/goal'
import type { Goal, Phase } from '../lib/types'
import { Button, Card, Chips, cx, Field, Meter, Note, NumField, Page, useUi } from '../ui'

export const PHASES: [Phase, string, string][] = [
  ['preparazione', 'Preparazione', 'Due settimane circa per registrare le abitudini. Nessuna riduzione.'],
  ['dimagrimento', 'Dimagrimento graduale', 'Porzioni leggermente più piccole di cereali e secondi, mai tagli drastici.'],
  ['mantenimento', 'Mantenimento', 'Porzioni piene, per tenere il peso raggiunto.'],
]
export default function Obiettivo() {
  const now = useNow(), goal = useGoal(), weights = useWeights(), profile = useProfile(), energy = useEnergy(), { run } = useUi()
  const last = weights?.at(-1)
  const [ready, setReady] = useState(false)
  const [type, setType] = useState<Goal['type']>('dimagrimento')
  const [kg, setKg] = useState<number>(), [target, setTarget] = useState<number>(), [date, setDate] = useState('')
  // Compila il modulo una volta sola, quando l'archivio ha risposto.
  useEffect(() => {
    if (ready || !weights || !profile) return
    void db.goals.get('current').then((g) => {
      setKg(weights.at(-1)?.kg)
      if (g) { setType(g.type); setTarget(g.targetWeight); setDate(g.targetDate ?? '') }
      setReady(true)
    })
  }, [weights, profile, ready])

  const diff = kg !== undefined && target !== undefined ? round1(kg - target) : undefined
  const ev = kg && target ? evaluateGoal({ current: kg, target, today: now.date, targetDate: type === 'dimagrimento' && date ? date : undefined, heightCm: profile?.heightCm, specialCare: profile?.specialCare }) : undefined
  const keep = type === 'mantenimento'
  const store = () => run(async () => {
    await db.transaction('rw', db.goals, db.weights, db.deletions, async () => {
      if (kg !== last?.kg) await save(db.weights, { id: now.date, date: now.date, kg: kg! })
      const newTarget = keep ? target ?? kg! : target!
      const restart = !goal || goal.targetWeight !== newTarget
      const phase = keep ? 'mantenimento' : goal && goal.type === type ? goal.phase : 'preparazione'
      await save<Goal>(db.goals, {
        id: 'current', type, targetWeight: newTarget, targetDate: keep ? undefined : date || undefined,
        // Cambiare meta non cancella i progressi: il punto di partenza resta, salvo diventi più basso del peso attuale.
        startWeight: restart ? Math.max(goal?.startWeight ?? kg!, kg!) : goal!.startWeight, startDate: goal?.startDate ?? now.date,
        phase, phaseStart: goal?.phase === phase ? goal.phaseStart : now.date,
      })
    })
  }, 'Obiettivo salvato')
  const setPhase = (phase: Phase) => goal && run(() => save(db.goals, { ...goal, phase, phaseStart: goal.phase === phase ? goal.phaseStart : now.date }), 'Fase aggiornata')
  const p = goal && last ? progress(goal, last.kg) : undefined
  const missing = missingForEnergy(profile)
  const valid = kg !== undefined && target !== undefined && ev && !['sottopeso', 'data'].includes(ev.status)

  return (
    <Page title="Il mio obiettivo" back>
      {goal && last && goal.type === 'dimagrimento' && p !== undefined && <Card title="Progressi">
        <p className="text-3xl font-bold">{num(last.kg, 1)} kg</p>
        <p className="mb-3 text-muted">partenza {num(goal.startWeight, 1)}, meta {num(goal.targetWeight, 1)}</p>
        <Meter value={p} label="Progresso verso l’obiettivo" /></Card>}
      <Card className="space-y-4">
        <Chips label="Tipo di obiettivo" value={type} onChange={setType} options={[['dimagrimento', 'Perdere peso'], ['mantenimento', 'Mantenere']]} />
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Peso attuale" unit="kg" value={kg} onChange={setKg} min={35} max={250} />
          <NumField label={keep ? 'Peso da mantenere' : 'Peso desiderato'} unit="kg" value={target} onChange={setTarget} min={35} max={250} />
          {!keep && <><NumField label="Kg da perdere" unit="kg" value={diff !== undefined && diff >= 0 ? diff : undefined} onChange={(n) => n !== undefined && kg && setTarget(round1(kg - n))} min={0} max={100} />
            <Field type="date" label="Entro il (facoltativo)" value={date} min={now.date} onChange={(e) => setDate(e.target.value)} /></>}
        </div>
        {!keep && ev && <div className="space-y-3" aria-live="polite">
          {ev.status === 'ok' && <Note tone="sage">
            {ev.pace ? <p><b>Ritmo richiesto: {num(ev.pace, 2)} kg a settimana</b> per {num(ev.weeks!)} settimane. È graduale.</p> : <p><b>Da perdere: {num(ev.diff, 1)} kg.</b></p>}
            <p>Tempo orientativo: da {ev.estimate![0]} a {ev.estimate![1]} settimane. È una stima, non una promessa: il ritmo reale varia e di solito rallenta.</p></Note>}
          {ev.status === 'veloce' && <Note><p><b>Servirebbero {num(ev.pace!, 2)} kg a settimana: troppo.</b> Un ritmo così richiede tagli drastici, difficili da reggere con i turni.</p>
            <p className="mt-1">Alternativa: {num(target!, 1)} kg entro il {fullDate(ev.alternative!.date!)}, circa {num(ev.alternative!.pace!, 2)} kg a settimana. Oppure tieni la data e punta a {num(ev.alternative!.weightByDate!, 1)} kg.</p>
            <div className="mt-3 flex flex-wrap gap-2"><Button small onClick={() => setDate(ev.alternative!.date!)}>Sposta la data</Button><Button small variant="light" onClick={() => setTarget(ev.alternative!.weightByDate!)}>Cambia il peso</Button></div></Note>}
          {ev.status === 'data' && <Note><b>La data è già passata o è oggi.</b> Una data realistica è il {fullDate(ev.alternative!.date!)}. <Button small className="mt-2" onClick={() => setDate(ev.alternative!.date!)}>Usa questa data</Button></Note>}
          {ev.status === 'sottopeso' && <Note><b>Peso troppo basso per la tua altezza.</b> L’app non propone obiettivi sotto {num(ev.alternative!.weight!, 1)} kg. <Button small className="mt-2" onClick={() => setTarget(ev.alternative!.weight!)}>Usa {num(ev.alternative!.weight!, 1)} kg</Button></Note>}
          {ev.status === 'aumento' && <Note>Il peso desiderato è più alto di quello attuale. L’app non prevede un piano per aumentare: scegli “Mantenere” oppure parlane con un professionista.</Note>}
          {ev.status === 'raggiunto' && <Note tone="sage">Sei già al peso desiderato: puoi passare al mantenimento.</Note>}
          {ev.status === 'cautela' && <Note>Hai indicato una situazione che richiede cautela: l’app registra i progressi ma non calcola ritmi né riduce le porzioni. Definisci l’obiettivo con il tuo medico.</Note>}
        </div>}
        <Button className="w-full" disabled={keep ? !kg || !target || ev?.status === 'sottopeso' : !valid} onClick={() => store()}>Salva obiettivo</Button>
        {ev?.status === 'veloce' && <p className="text-sm text-muted">Puoi salvare comunque la tua data: le porzioni resteranno calcolate sul ritmo graduale.</p>}
      </Card>

      {goal && <Card title="Fase del percorso"><div className="space-y-2">{PHASES.map(([id, label, text], i) => (
        <button key={id} type="button" aria-pressed={goal.phase === id} onClick={() => setPhase(id)} className={cx('flex w-full gap-3 rounded-xl border p-3 text-left', goal.phase === id ? 'border-sage-600 bg-sage-50' : 'border-stone-line')}>
          <span className={cx('grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold', goal.phase === id ? 'bg-sage-600 text-white' : 'bg-stone-100')}>{i + 1}</span>
          <span><b className="font-semibold">{label}</b><span className="block text-sm text-muted">{text}{goal.phase === id && ` Attiva da ${Math.max(1, diffDays(goal.phaseStart, now.date) + 1)} ${diffDays(goal.phaseStart, now.date) ? 'giorni' : 'giorno'}.`}</span></span></button>))}</div></Card>}

      <Card title="Energia indicativa">
        {energy ? <><p>Circa <b>{num(energy.range[0])}–{num(energy.range[1])} kcal al giorno</b> in questa fase.</p>
          <p className="mt-1 text-sm text-muted">Mantenimento stimato: {num(energy.maintenance)} kcal{energy.deficit > 0 ? `, riduzione moderata di circa ${num(Math.round(energy.deficit / 10) * 10)} kcal` : ''}. Formula Mifflin-St Jeor per livello di attività: l’errore individuale può superare il 10%. Serve a proporzionare il menu, non è un limite da rispettare.</p></>
          : profile?.specialCare ? <p className="text-muted">Disattivata: hai indicato una situazione da seguire con un professionista.</p>
          : profile?.sex === 'nd' ? <p className="text-muted">Senza il sesso la formula non è applicabile: l’app usa porzioni standard.</p>
          : missing.length ? <p>Mancano: <b>{missing.join(', ')}</b>. Finché non li aggiungi, l’app usa porzioni standard. <Link to="/impostazioni" className="font-semibold text-sage-700 underline">Completa il profilo</Link></p>
          : <p className="text-muted">Registra il peso per avere una stima.</p>}
      </Card>
    </Page>
  )
}
