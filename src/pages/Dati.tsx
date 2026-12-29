import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSettings } from '../hooks'
import { CSV_EXPORTS, download, exportCsv, exportJson, fileName, readBackup, restore, sizeLabel, wipe, type CsvKind } from '../lib/backup'
import { db, patchSettings } from '../lib/db'
import { fullDate, iso } from '../lib/dates'
import { Button, Card, Check, Field, Note, Page, Sheet, useUi } from '../ui'

export default function Dati() {
  const { run, toast } = useUi(), s = useSettings(), nav = useNavigate()
  const [photos, setPhotos] = useState(true), [busy, setBusy] = useState(false), [b, setB] = useState<ReturnType<typeof readBackup>>()
  const [del, setDel] = useState(false), [word, setWord] = useState(''), [info, setInfo] = useState<{ used: number; safe: boolean }>()
  const count = useLiveQuery(() => db.profile.count()) ?? 0
  useEffect(() => { void (async () => { const e = await navigator.storage?.estimate?.(); setInfo({ used: e?.usage ?? 0, safe: (await navigator.storage?.persisted?.()) ?? false }) })() }, [])
  const backup = async () => { setBusy(true); await run(async () => { const t = await exportJson(photos); download(t, fileName(photos ? 'backup' : 'dati', 'json'), 'application/json'); if (photos) await patchSettings({ lastBackup: Date.now() }) }, 'File creato: lo trovi nei Download'); setBusy(false) }
  const csv = (k: CsvKind) => run(async () => { const r = await exportCsv(k); if (!r.rows) { toast('Non ci sono ancora dati in questa sezione.'); return } download(r.csv, fileName(k, 'csv'), 'text/csv;charset=utf-8'); toast(`${r.rows} righe esportate`) })
  const pick = async (f?: File) => { if (!f) return; try { setB(readBackup(await f.text())) } catch (e) { toast((e as Error).message) } }
  const doRestore = async (mode: 'sostituisci' | 'unisci') => { if (await run(() => restore(b!, mode), 'Dati ripristinati')) { setB(undefined); nav('/') } }
  return (
    <Page title="Dati e backup" back>
      <Note>I dati stanno solo su questo telefono. Se lo perdi, disinstalli l’app o cancelli i dati di Chrome, si perdono: tieni una copia altrove, per esempio su Drive.</Note>
      <Card title="Backup completo"><p className="mb-1 text-muted">{s.lastBackup ? `Ultimo: ${fullDate(iso(new Date(s.lastBackup)))}.` : 'Nessun backup ancora.'}</p><Check checked={photos} onChange={setPhotos}>Includi le foto</Check><Button className="w-full" disabled={busy || !count} onClick={backup}>{busy ? 'Preparo il file…' : 'Scarica backup JSON'}</Button><p className="mt-2 text-sm text-muted">Il file non è cifrato: conservalo in un posto tuo.</p></Card>
      <Card title="Ripristina"><p className="mb-3 text-muted">Scegli un file di backup creato da questa app.</p><label className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-sage-100 font-semibold text-sage-800 focus-within:outline-2">Scegli backup<input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} /></label></Card>
      <Card title="Esporta in CSV"><p className="mb-3 text-muted">Si aprono con Excel o Fogli Google.</p><div className="grid grid-cols-2 gap-2">{(Object.entries(CSV_EXPORTS) as [CsvKind, string][]).map(([k, l]) => <Button key={k} small variant="soft" className="min-h-11" onClick={() => csv(k)}>{l}</Button>)}</div></Card>
      {info && <Card title="Archivio"><p>Spazio usato: {sizeLabel(info.used)}.</p><p className="mt-1 text-muted">{info.safe ? 'Protetto: Android non lo cancella per liberare spazio.' : 'Non ancora protetto: se il telefono è quasi pieno, il browser potrebbe cancellarlo. Installa l’app sulla schermata Home e riprova.'}</p>{!info.safe && <Button small variant="soft" className="mt-3" onClick={async () => { const ok = await navigator.storage?.persist?.(); setInfo({ ...info, safe: !!ok }); toast(ok ? 'Archivio protetto' : 'Il browser non ha concesso la protezione: riprova dopo l’installazione.') }}>Proteggi l’archivio</Button>}</Card>}
      <Card title="Cancella tutto"><p className="mb-3 text-muted">Elimina definitivamente tutti i dati da questo telefono.</p><Button variant="danger" className="w-full" onClick={() => setDel(true)}>Cancella tutti i dati</Button></Card>
      {b && <Sheet title="Ripristinare questo backup?" onClose={() => setB(undefined)} footer={count ? <><Button variant="soft" onClick={() => doRestore('unisci')}>Unisci</Button><Button variant="danger" onClick={() => doRestore('sostituisci')}>Sostituisci tutto</Button></> : <Button onClick={() => doRestore('sostituisci')}>Ripristina</Button>}><p>Backup del {fullDate(iso(new Date(b.exportedAt)))}, {b.count} elementi.</p>{count > 0 && <><p><b>Unisci</b> aggiunge ciò che manca e, dove c’è conflitto, tiene il dato più recente.</p><p><b>Sostituisci tutto</b> elimina i dati attuali e mette quelli del backup.</p></>}</Sheet>}
      {del && <Sheet title="Cancellare tutti i dati?" onClose={() => setDel(false)} footer={<Button variant="danger" disabled={word.trim().toUpperCase() !== 'CANCELLA'} onClick={async () => { if (await run(() => wipe(), 'Dati cancellati')) nav('/') }}>Cancella definitivamente</Button>}><p>Non si può annullare. Se vuoi conservarli, scarica prima un backup.</p><Field label="Scrivi CANCELLA per confermare" value={word} onChange={(e) => setWord(e.target.value)} autoCapitalize="characters" /></Sheet>}
    </Page>
  )
}
