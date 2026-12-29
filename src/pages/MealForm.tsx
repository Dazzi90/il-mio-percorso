import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { db, remove, save, uid } from '../lib/db'
import { FOODS } from '../lib/foods'
import { compress } from '../lib/images'
import { SLOT_LABEL, SLOTS, type Meal, type MealItem } from '../lib/types'
import { Area, Button, Field, IconButton, Note, NumField, Photo, Scale, Select, Sheet, useUi } from '../ui'

export type MealDraft = Omit<Meal, 'updatedAt'>
const UNITS = ['g', 'ml', 'porzione', 'piatto', 'fetta', 'pezzo', 'cucchiaio', 'cucchiaino', 'tazza', 'tazzina', 'bicchiere', 'vasetto']
export const itemText = (i: MealItem) => `${i.name}${i.qty ? ` ${String(i.qty).replace('.', ',')} ${i.unit}` : ''}${i.state ? ` (peso ${i.state})` : ''}`

export function MealForm({ draft, isNew, onClose }: { draft: MealDraft; isNew: boolean; onClose: () => void }) {
  const { run, toast, confirm } = useUi()
  const [m, setM] = useState<MealDraft>({ ...draft, items: draft.items.length ? draft.items : [{ name: '', unit: 'g' }] })
  const [busy, setBusy] = useState(false)
  const custom = useLiveQuery(() => db.foods.toArray()) ?? []
  const set = (p: Partial<MealDraft>) => setM({ ...m, ...p })
  const item = (i: number, p: Partial<MealItem>) => set({ items: m.items.map((x, j) => (j === i ? { ...x, ...p } : x)) })
  // Scegliendo un alimento noto si compila la porzione, solo se la quantità è ancora vuota.
  const named = (i: number, name: string) => {
    const f = FOODS.find((x) => x.name === name), c = custom.find((x) => x.name === name)
    const fill = m.items[i].qty === undefined
    item(i, { name, ...(f && fill && { qty: f.portion, unit: 'g', state: f.state }), ...(c && fill && { qty: c.portion, unit: c.unit, state: c.state }) })
  }
  const clean = () => m.items.map((i) => ({ ...i, name: i.name.trim() })).filter((i) => i.name)
  const go = async () => {
    if (!clean().length && !m.photo && !m.notes?.trim()) return toast('Aggiungi almeno un alimento, una foto o una nota.')
    if (await run(() => save<Meal>(db.meals, { ...m, items: clean(), notes: m.notes?.trim() || undefined }), 'Pasto salvato')) onClose()
  }
  const pick = async (f?: File) => { if (!f) return; setBusy(true); try { set({ photo: await compress(f) }) } catch (e) { toast((e as Error).message) } setBusy(false) }
  const habit = () => {
    const items = clean()
    if (!items.length) return toast('Aggiungi prima gli alimenti.')
    return run(async () => save(db.templates, { id: uid(), name: items.map((i) => i.name).slice(0, 2).join(' e '), slot: m.slot, time: m.time, items, order: Date.now() }), 'Aggiunto ai pasti abituali')
  }
  return (
    <Sheet title={isNew ? 'Nuovo pasto' : 'Modifica pasto'} onClose={onClose} footer={<>
      {!isNew && <Button variant="danger" onClick={async () => { if (await confirm({ title: 'Eliminare il pasto?', text: 'Verrà tolto dal diario insieme alla foto.', yes: 'Elimina' }) && await run(() => remove(db.meals, m.id), 'Pasto eliminato')) onClose() }}>Elimina</Button>}
      <Button onClick={go} disabled={busy}>Salva</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Select className="col-span-2" label="Pasto" value={m.slot} onChange={(slot) => set({ slot })} options={SLOTS.map((s) => [s, SLOT_LABEL[s]])} />
        <Field type="date" label="Data" value={m.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
        <Field type="time" label="Ora" value={m.time} onChange={(e) => e.target.value && set({ time: e.target.value })} />
      </div>
      <datalist id="alimenti">{[...custom.map((c) => c.name), ...FOODS.map((f) => f.name)].map((n) => <option key={n} value={n} />)}</datalist>
      <div className="space-y-3"><h3 className="text-sm font-semibold">Alimenti</h3>
        {m.items.map((i, k) => (
          <div key={k} className="space-y-2 rounded-xl bg-sand-50 p-3">
            <div className="flex gap-1"><input className="field" list="alimenti" aria-label={`Alimento ${k + 1}`} placeholder="Es. pasta al pomodoro" value={i.name} onChange={(e) => named(k, e.target.value)} />
              <IconButton label={`Togli alimento ${k + 1}`} onClick={() => set({ items: m.items.length > 1 ? m.items.filter((_, j) => j !== k) : [{ name: '', unit: 'g' }] })}><Trash2 size={18} /></IconButton></div>
            <div className="grid grid-cols-3 gap-2">
              <NumField label="Quantità" value={i.qty} onChange={(qty) => item(k, { qty })} max={5000} />
              <Select label="Unità" value={i.unit} onChange={(unit) => item(k, { unit })} options={[...new Set([...UNITS, i.unit])].map((u) => [u, u])} />
              <Select label="Peso" value={i.state || ('nd' as string)} onChange={(v) => item(k, { state: v === 'nd' ? '' : (v as 'crudo' | 'cotto') })} options={[['nd', '–'], ['crudo', 'a crudo'], ['cotto', 'da cotto']]} />
            </div>
          </div>))}
        <Button small variant="soft" onClick={() => set({ items: [...m.items, { name: '', unit: 'g' }] })}><Plus size={17} />Aggiungi alimento</Button>
      </div>
      <Scale label="Fame prima" value={m.hunger} onChange={(hunger) => set({ hunger })} low="Poca" high="Tanta" />
      <Scale label="Sazietà dopo" value={m.fullness} onChange={(fullness) => set({ fullness })} low="Ho ancora fame" high="Molto sazio" />
      {m.photo ? <div className="relative"><Photo blob={m.photo} alt="Foto del pasto" className="max-h-64 w-full rounded-xl object-cover" /><Button small variant="light" className="absolute right-2 top-2" onClick={() => set({ photo: undefined })}>Togli foto</Button></div>
        : <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-400 font-semibold text-sage-700 focus-within:outline-2"><Camera size={19} />{busy ? 'Elaboro…' : 'Aggiungi una foto'}<input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>}
      <Area label="Note" value={m.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      <Button variant="ghost" className="w-full" onClick={habit}>Salva tra i pasti abituali</Button>
      {m.source === 'mensa' && <Note>Questo pasto viene dalla mensa: se cambi i piatti lì e lo registri di nuovo, gli alimenti si aggiornano.</Note>}
    </Sheet>
  )
}
