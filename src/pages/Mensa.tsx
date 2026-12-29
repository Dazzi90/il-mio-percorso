import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, Pencil, ScanText, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNow, useSettings } from '../hooks'
import { db, remove, save, uid } from '../lib/db'
import { addDays, longDate, weekday, weekDays, weekdayLong, weekLabel, weekStart } from '../lib/dates'
import { compress } from '../lib/images'
import { linesToDishes, readPhoto, type ReadLine } from '../lib/ocr'
import { canteenGuide, guessCategory, sortDishes } from '../lib/plan'
import { dayTypeOf } from '../lib/schedule'
import { CATEGORIES, CATEGORY_LABEL, type CanteenDish, type CanteenMenu, type DishCategory, type Meal } from '../lib/types'
import { Area, Button, Card, Chips, cx, Empty, Field, IconButton, Note, Page, Photo, Select, Sheet, Stepper, useUi } from '../ui'

const CAT_OPTS = CATEGORIES.map((c) => [c, CATEGORY_LABEL[c]] as [DishCategory, string])
type Line = ReadLine & { on: boolean; key: number }

export default function Mensa() {
  const now = useNow(), settings = useSettings(), { run, toast, confirm } = useUi()
  const [day, setDay] = useState(now.date), [meal, setMeal] = useState<'pranzo' | 'cena'>('pranzo')
  const [add, setAdd] = useState(false), [text, setText] = useState(''), [cat, setCat] = useState<DishCategory | 'auto'>('auto')
  const [edit, setEdit] = useState<CanteenDish>(), [view, setView] = useState<CanteenMenu>()
  const [busy, setBusy] = useState(false), [ocr, setOcr] = useState<number>(), [lines, setLines] = useState<Line[]>()
  const [history, setHistory] = useState(false)
  const week = weekStart(day)
  const menus = useLiveQuery(() => db.canteenMenus.where('week').equals(week).sortBy('createdAt'), [week]) ?? []
  const dishes = useLiveQuery(() => db.canteenDishes.where('date').between(week, addDays(week, 6), true, true).toArray(), [week]) ?? []
  const shift = useLiveQuery(() => db.shifts.get(day), [day])
  const past = useLiveQuery(async () => {
    const m = new Map<string, { d: number; e: number; p: number }>()
    const at = (w: string) => { if (!m.has(w)) m.set(w, { d: 0, e: 0, p: 0 }); return m.get(w)! }
    await db.canteenDishes.each((x) => { const r = at(weekStart(x.date)); r.d++; if (x.eaten) r.e++ })
    for (const k of await db.canteenMenus.orderBy('week').keys()) at(k as string).p++
    return [...m].sort((a, b) => b[0].localeCompare(a[0]))
  }) ?? []
  const of = sortDishes(dishes.filter((d) => d.date === day && d.meal === meal)), eaten = of.filter((d) => d.eaten)
  const mealId = `mensa-${day}-${meal}`
  const logged = useLiveQuery(() => db.meals.get(mealId), [mealId])

  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    for (const f of files) {
      try { const photo = await compress(f, 2200, 0.85); await run(() => save(db.canteenMenus, { id: uid(), week, photo, createdAt: Date.now() }), 'Foto salvata') }
      catch (e) { toast((e as Error).message) }
    }
    setBusy(false)
  }
  const addDishes = async () => {
    const names = text.split('\n').map((x) => x.trim()).filter(Boolean)
    if (!names.length) return toast('Scrivi almeno un piatto.')
    if (await run(() => db.transaction('rw', db.canteenDishes, db.deletions, async () => {
      for (const name of names) await save<CanteenDish>(db.canteenDishes, { id: uid(), date: day, meal, name, category: cat === 'auto' ? guessCategory(name) : cat, eaten: false })
    }), names.length === 1 ? 'Piatto aggiunto' : `${names.length} piatti aggiunti`)) { setAdd(false); setText('') }
  }
  const read = async (m: CanteenMenu) => {
    setOcr(0)
    try {
      const l = linesToDishes(await readPhoto(m.photo, setOcr))
      if (!l.length) toast('Non sono riuscito a leggere piatti in questa foto. Prova con più luce o scrivili a mano.')
      else { setLines(l.map((x, key) => ({ ...x, on: x.known, key }))); setView(undefined) }
    } catch (e) { console.error(e); toast('Lettura non riuscita. La prima volta serve la connessione per scaricare il lettore.') }
    setOcr(undefined)
  }
  const saveLines = async () => {
    const l = lines!.filter((x) => x.on && x.text.trim())
    if (!l.length) return toast('Seleziona almeno una riga.')
    if (await run(() => db.transaction('rw', db.canteenDishes, db.deletions, async () => {
      for (const x of l) await save<CanteenDish>(db.canteenDishes, { id: uid(), date: x.day === undefined ? day : addDays(week, x.day), meal, name: x.text.trim(), category: x.category, eaten: false })
    }), `${l.length} piatti salvati`)) setLines(undefined)
  }
  const toDiary = () => run(async () => {
    const items = eaten.map((d) => ({ name: d.name + (d.qty ? ` – ${d.qty}` : ''), qty: d.qty ? undefined : 1, unit: 'porzione' }))
    await save<Meal>(db.meals, { ...logged, id: mealId, date: day, slot: meal, time: logged?.time ?? settings.times[dayTypeOf(shift)].meals[meal], items, source: 'mensa' })
  }, logged ? 'Diario aggiornato' : 'Registrato nel diario')
  const setLine = (key: number, p: Partial<Line>) => setLines(lines!.map((l) => (l.key === key ? { ...l, ...p } : l)))

  return (
    <Page title="Mensa" action={<Button small variant="soft" onClick={() => setHistory(true)}>Storico</Button>}>
      <Stepper label={weekLabel(week)} onPrev={() => setDay(addDays(day, -7))} onNext={() => setDay(addDays(day, 7))} onReset={week !== weekStart(now.date) ? () => setDay(now.date) : undefined} resetLabel="Questa settimana" />
      <Card title="Foto del menu">
        <div className="flex gap-3 overflow-x-auto pb-1">
          {menus.map((m, i) => <button key={m.id} type="button" onClick={() => setView(m)} className="shrink-0"><Photo blob={m.photo} alt={`Menu ${i + 1}, apri`} className="h-28 w-24 rounded-xl border border-stone-line object-cover" /></button>)}
          <label className={cx('flex h-28 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-stone-400 text-center text-sm font-semibold text-sage-700 focus-within:outline-2', menus.length ? 'w-24' : 'w-full')}><Camera />{busy ? 'Salvo…' : 'Aggiungi foto'}<input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = '' }} /></label>
        </div>
        {menus.length > 0 && !dishes.length && <p className="mt-2 text-sm text-muted">Apri una foto per leggerne i piatti, oppure scrivili a mano qui sotto.</p>}
      </Card>
      <div role="group" aria-label="Giorno" className="grid grid-cols-7 gap-1">{weekDays(week).map((d) => (
        <button key={d} type="button" aria-pressed={d === day} aria-label={longDate(d)} onClick={() => setDay(d)} className={cx('flex min-h-14 flex-col items-center justify-center rounded-xl', d === day ? 'bg-sage-600 text-white' : 'border border-stone-line bg-white', d === now.date && d !== day && 'border-sage-500')}>
          <span className="text-xs">{weekday(d)}</span><b>{Number(d.slice(8))}</b><span className={cx('mt-0.5 size-1.5 rounded-full', dishes.some((x) => x.date === d) ? (d === day ? 'bg-white' : 'bg-sage-500') : 'bg-transparent')} /></button>))}</div>
      {(settings.canteenDinner || meal === 'cena') && <Chips label="Pasto" value={meal} onChange={setMeal} options={[['pranzo', 'Pranzo'], ['cena', 'Cena']]} />}
      <Card title={`${weekdayLong(day)}, ${meal}`} action={<Button small onClick={() => setAdd(true)}>Aggiungi piatti</Button>}>
        {!of.length && <Empty>Nessun piatto inserito per questo giorno.</Empty>}
        {CATEGORIES.map((c) => { const l = of.filter((d) => d.category === c); return l.length > 0 && <div key={c} className="mb-3"><h3 className="text-sm font-bold text-muted">{CATEGORY_LABEL[c]}</h3>
          {l.map((d) => <div key={d.id} className="flex items-start border-t border-stone-line first-of-type:border-0">
            <label className="flex flex-1 cursor-pointer gap-3 py-2.5"><input type="checkbox" className="mt-0.5 size-5 accent-sage-600" checked={d.eaten} onChange={(e) => run(() => save(db.canteenDishes, { ...d, eaten: e.target.checked }))} />
              <span><span className="font-medium">{d.name}</span><span className="block text-sm text-muted">{d.qty || canteenGuide(d.category, d.name)}</span></span></label>
            <IconButton label={`Modifica ${d.name}`} onClick={() => setEdit(d)}><Pencil size={17} /></IconButton></div>)}</div> })}
        {of.length > 0 && <><p className="mb-3 text-sm text-muted">Spunta quello che hai mangiato davvero. Le quantità sono indicative: regolati con la fame.</p>
          <Button className="w-full" disabled={!eaten.length} onClick={toDiary}>{logged ? 'Aggiorna nel diario' : 'Registra nel diario'}</Button></>}
      </Card>
      {eaten.length > 0 && meal === 'pranzo' && <Note tone="sage">La cena di {weekdayLong(day).toLowerCase()} nel menu settimanale tiene conto di questi piatti.</Note>}
      {of.length > 0 && !eaten.length && <Note><b>Un vassoio equilibrato:</b> un primo oppure una zuppa, un secondo, un contorno di verdura. Se prendi patate, valgono come pane o pasta.</Note>}

      {add && <Sheet title={`Piatti di ${weekdayLong(day).toLowerCase()}`} onClose={() => setAdd(false)} footer={<Button onClick={addDishes}>Salva</Button>}>
        <Area label="Un piatto per riga" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Penne al pomodoro\nPollo arrosto\nInsalata mista'} />
        <Select label="Categoria" value={cat} onChange={setCat} options={[['auto', 'Riconosci dal nome'], ...CAT_OPTS]} />
        <p className="text-sm text-muted">Se la categoria riconosciuta è sbagliata, puoi cambiarla dopo.</p></Sheet>}
      {edit && <Sheet title="Modifica piatto" onClose={() => setEdit(undefined)} footer={<><Button variant="danger" onClick={async () => { if (await run(() => remove(db.canteenDishes, edit.id), 'Piatto eliminato', () => save(db.canteenDishes, edit))) setEdit(undefined) }}>Elimina</Button>
        <Button disabled={!edit.name.trim()} onClick={async () => { if (await run(() => save(db.canteenDishes, { ...edit, name: edit.name.trim(), qty: edit.qty?.trim() || undefined }), 'Piatto salvato')) setEdit(undefined) }}>Salva</Button></>}>
        <Field label="Nome" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
        <Select label="Categoria" value={edit.category} onChange={(category) => setEdit({ ...edit, category })} options={CAT_OPTS} />
        <Field type="date" label="Giorno" value={edit.date} onChange={(e) => e.target.value && setEdit({ ...edit, date: e.target.value })} />
        <Field label="Quantità mangiata" value={edit.qty ?? ''} placeholder={canteenGuide(edit.category, edit.name)} onChange={(e) => setEdit({ ...edit, qty: e.target.value })} hint="Anche a parole: mezza porzione, due mestoli, 200 g cotto." /></Sheet>}
      {view && <Sheet title="Foto del menu" onClose={() => ocr === undefined && setView(undefined)} footer={<><Button variant="danger" disabled={ocr !== undefined} onClick={async () => { if (await confirm({ title: 'Eliminare la foto?', text: 'I piatti già inseriti restano.', yes: 'Elimina' }) && await run(() => remove(db.canteenMenus, view.id), 'Foto eliminata')) setView(undefined) }}><Trash2 size={18} />Elimina</Button>
        <Button disabled={ocr !== undefined} onClick={() => read(view)}><ScanText size={18} />{ocr === undefined ? 'Leggi i piatti' : `Leggo… ${Math.round(ocr * 100)}%`}</Button></>}>
        <p className="text-sm text-muted">La lettura avviene sul telefono e la foto non viene inviata a nessuno. Funziona con menu stampati e foto nitide; controlla sempre il risultato.</p>
        <div className="overflow-auto rounded-xl"><Photo blob={view.photo} alt="Menu della mensa" className="w-full" /></div></Sheet>}
      {lines && <Sheet title="Controlla i piatti letti" onClose={() => setLines(undefined)} footer={<Button onClick={saveLines}>Salva {lines.filter((l) => l.on).length} piatti</Button>}>
        <p className="text-sm text-muted">Correggi gli errori e togli le righe che non sono piatti. Nelle tabelle con più colonne le righe possono mescolarsi: verifica i giorni.</p>
        {lines.map((l) => <div key={l.key} className={cx('space-y-2 rounded-xl p-3', l.on ? 'bg-sage-50' : 'bg-stone-50')}>
          <div className="flex items-center gap-3"><input type="checkbox" aria-label={`Includi ${l.text}`} className="size-5 shrink-0 accent-sage-600" checked={l.on} onChange={(e) => setLine(l.key, { on: e.target.checked })} /><input className="field" aria-label="Nome del piatto" value={l.text} onChange={(e) => setLine(l.key, { text: e.target.value })} /></div>
          {l.on && <div className="grid grid-cols-2 gap-2"><Select label="Giorno" value={String(l.day ?? weekDays(week).indexOf(day))} onChange={(v) => setLine(l.key, { day: Number(v) })} options={weekDays(week).map((d, i) => [String(i), weekdayLong(d)])} /><Select label="Categoria" value={l.category} onChange={(category) => setLine(l.key, { category })} options={CAT_OPTS} /></div>}</div>)}</Sheet>}
      {history && <Sheet title="Storico dei menu" onClose={() => setHistory(false)}>{past.length ? <ul className="divide-y divide-stone-line">{past.map(([w, r]) => <li key={w}><button type="button" className="flex min-h-14 w-full items-center justify-between text-left" onClick={() => { setDay(w); setHistory(false) }}><b className="font-semibold">{weekLabel(w)}</b><span className="text-sm text-muted">{r.d} piatti, {r.e} mangiati, {r.p} foto</span></button></li>)}</ul> : <Empty>Ancora nessun menu salvato.</Empty>}</Sheet>}
    </Page>
  )
}
