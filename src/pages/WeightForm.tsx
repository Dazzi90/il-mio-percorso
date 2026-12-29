import { useState } from 'react'
import { useNow, useWeights } from '../hooks'
import { db, remove, save } from '../lib/db'
import type { Weight } from '../lib/types'
import { Button, Field, NumField, Sheet, useUi } from '../ui'
export function WeightForm({ old, onClose }: { old?: Weight; onClose: () => void }) {
  const { run, confirm } = useUi(), now = useNow(), last = useWeights()?.at(-1)
  const [kg, setKg] = useState(old?.kg), [date, setDate] = useState(old?.date ?? now.date), [note, setNote] = useState(old?.note ?? '')
  const go = async () => {
    const there = await db.weights.get(date)
    if (there && there.id !== old?.id && !(await confirm({ title: 'Sostituire il peso?', text: `In questa data hai già ${String(there.kg).replace('.', ',')} kg.`, yes: 'Sostituisci' }))) return
    if (await run(async () => { if (old && old.id !== date) await remove(db.weights, old.id); await save(db.weights, { id: date, date, kg: kg!, note: note.trim() || undefined }) }, 'Peso salvato')) onClose()
  }
  return <Sheet title={old ? 'Modifica peso' : 'Registra il peso'} onClose={onClose} footer={<>{old && <Button variant="danger" onClick={async () => { if (await run(() => remove(db.weights, old.id), 'Eliminato', () => save(db.weights, old))) onClose() }}>Elimina</Button>}<Button disabled={!kg} onClick={go}>Salva</Button></>}>
    <NumField label="Peso" unit="kg" value={kg} onChange={setKg} min={35} max={250} placeholder={last && String(last.kg).replace('.', ',')} />
    <Field type="date" label="Data" value={date} max={now.date} onChange={(e) => e.target.value && setDate(e.target.value)} />
    <Field label="Nota (facoltativa)" value={note} onChange={(e) => setNote(e.target.value)} />
    <p className="text-sm text-muted">Una volta a settimana basta: stesso giorno, al risveglio. Variazioni di 1-2 kg da un giorno all’altro sono quasi sempre acqua.</p>
  </Sheet>
}
