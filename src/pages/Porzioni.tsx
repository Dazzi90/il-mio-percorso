import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { db, remove, save, uid } from '../lib/db'
import { FOODS, household, quantity, swaps } from '../lib/foods'
import type { CustomFood } from '../lib/types'
import { Button, Card, Field, IconButton, Note, NumField, Page, Select, Sheet, useUi } from '../ui'

export default function Porzioni() {
  const { run } = useUi(), [q, setQ] = useState(''), [f, setF] = useState<Partial<CustomFood>>()
  const custom = useLiveQuery(() => db.foods.orderBy('name').toArray()) ?? []
  const hit = (n: string) => n.toLowerCase().includes(q.trim().toLowerCase())
  const list = FOODS.filter((x) => hit(x.name)), mine = custom.filter((x) => hit(x.name))
  return (
    <Page title="Porzioni e alimenti" back action={<Button small onClick={() => setF({ unit: 'g', state: '' })}><Plus size={18} />Alimento</Button>}>
      <Note>Porzioni standard per un adulto, in linea con i riferimenti italiani LARN. Il menu le adatta a te. “A crudo” vuol dire pesato prima della cottura.</Note>
      <Field type="search" label="Cerca" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Es. riso" />
      {mine.length > 0 && <Card title="I miei alimenti"><ul className="divide-y divide-stone-line">{mine.map((c) => <li key={c.id} className="flex items-center gap-2 py-1.5"><div className="flex-1"><b className="font-semibold">{c.name}</b><p className="text-sm text-muted">{c.portion} {c.unit}{c.state && (c.state === 'crudo' ? ' a crudo' : ' da cotto')}{c.household && `, ${c.household}`}</p>{c.notes && <p className="text-sm text-muted">{c.notes}</p>}</div><IconButton label={`Modifica ${c.name}`} onClick={() => setF(c)}><Pencil size={17} /></IconButton></li>)}</ul></Card>}
      <Card title="Porzioni di riferimento"><ul className="divide-y divide-stone-line">{list.map((x) => { const s = swaps(x.id, x.portion); return <li key={x.id} className="py-2.5"><div className="flex justify-between gap-3"><b className="font-semibold">{x.name}</b><span className="text-right">{quantity(x, x.portion)}</span></div>{x.id !== 'uova' && <p className="text-sm text-muted">{household(x, x.portion)}</p>}
        {s.length > 0 && <details className="text-sm"><summary className="min-h-8 py-1 font-semibold text-sage-700">Equivale a</summary><p className="text-muted">{s.map((a) => `${a.food.name.toLowerCase()} ${quantity(a.food, a.g)}`).join('; ')}</p></details>}</li> })}</ul>{!list.length && <p className="text-muted">Nessun alimento trovato. Puoi aggiungerlo tu.</p>}</Card>
      {f && <Sheet title={f.id ? 'Modifica alimento' : 'Nuovo alimento'} onClose={() => setF(undefined)} footer={<>{f.id && <Button variant="danger" onClick={async () => { if (await run(() => remove(db.foods, f.id!), 'Eliminato', () => save(db.foods, f as CustomFood))) setF(undefined) }}>Elimina</Button>}<Button disabled={!f.name?.trim() || !f.portion} onClick={async () => { if (await run(() => save(db.foods, { ...(f as CustomFood), id: f.id ?? uid(), name: f.name!.trim() }), 'Alimento salvato')) setF(undefined) }}>Salva</Button></>}>
        <Field label="Nome" value={f.name ?? ''} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <div className="grid grid-cols-3 gap-2"><NumField label="Porzione" value={f.portion} onChange={(portion) => setF({ ...f, portion })} min={1} max={2000} /><Select label="Unità" value={f.unit ?? 'g'} onChange={(unit) => setF({ ...f, unit })} options={[['g', 'g'], ['ml', 'ml'], ['pezzo', 'pezzo'], ['fetta', 'fetta']]} /><Select label="Peso" value={f.state || ('nd' as string)} onChange={(v) => setF({ ...f, state: v === 'nd' ? '' : (v as 'crudo') })} options={[['nd', '–'], ['crudo', 'a crudo'], ['cotto', 'da cotto']]} /></div>
        <Field label="Misura di casa (facoltativa)" placeholder="Es. 2 cucchiai" value={f.household ?? ''} onChange={(e) => setF({ ...f, household: e.target.value })} /><Field label="Note (facoltative)" value={f.notes ?? ''} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        <p className="text-sm text-muted">Lo troverai tra i suggerimenti del diario.</p></Sheet>}
    </Page>
  )
}
