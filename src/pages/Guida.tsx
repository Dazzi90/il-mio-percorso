import { useEffect, useState } from 'react'
import { Button, Card, Note, Page } from '../ui'
type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let saved: Prompt | undefined
if (typeof window !== 'undefined') addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); saved = e as Prompt; dispatchEvent(new Event('install-ready')) })
const L = 'list-decimal space-y-2 pl-5 marker:font-bold marker:text-sage-600'
export default function Guida() {
  const [can, setCan] = useState(!!saved), [done, setDone] = useState(() => matchMedia('(display-mode: standalone)').matches)
  useEffect(() => { const r = () => setCan(true), i = () => { setDone(true); setCan(false) }; addEventListener('install-ready', r); addEventListener('appinstalled', i); return () => { removeEventListener('install-ready', r); removeEventListener('appinstalled', i) } }, [])
  return (
    <Page title="Guida" back>
      <Card title="Installare su Android">{done ? <p>L’app è installata. Funziona anche senza connessione.</p> : <>
        {can && <Button className="mb-4 w-full" onClick={async () => { await saved?.prompt(); if ((await saved?.userChoice)?.outcome === 'accepted') setCan(false); saved = undefined; setCan(false) }}>Installa ora</Button>}
        <ol className={L}><li>Apri l’indirizzo dell’app con Chrome.</li><li>Tocca i tre puntini in alto a destra.</li><li>Scegli “Aggiungi a schermata Home”, poi “Installa”.</li><li>Aprila dalla nuova icona e usala sempre da lì.</li></ol>
        <p className="mt-3 text-sm text-muted">Se la voce non c’è, controlla che l’indirizzo inizi con https e di non essere in incognito.</p></>}</Card>
      <Card title="Come usarla ogni giorno"><ol className={L}><li>Una volta a settimana inserisci i turni, da Turni → Più giorni.</li><li>Fotografa il menu della mensa e inserisci i piatti.</li><li>Dopo pranzo spunta cosa hai mangiato: la cena proposta ne tiene conto.</li><li>Registra gli altri pasti dal Diario, con i pulsanti dei pasti abituali.</li><li>Pesati una volta a settimana e la domenica guarda l’Analisi.</li></ol></Card>
      <Card title="Huawei Watch GT 2 e Huawei Health"><p>Non esiste un collegamento automatico: Huawei Health non offre a un’app web personale un modo per leggere i dati, e non esporta un CSV dei passi. Hai tre strade.</p>
        <h3 className="mb-1 mt-4 font-bold">A mano, 10 secondi</h3><p>Leggi i passi in Huawei Health e toccali nella Home. È la strada più pratica.</p>
        <h3 className="mb-1 mt-4 font-bold">File ufficiali di Huawei</h3><ol className={L}><li>Entra in privacy.consumer.huawei.com con il tuo ID Huawei e richiedi una copia dei dati, categoria Salute.</li><li>Quando arriva l’avviso, scarica ed estrai l’archivio.</li><li>Allenamenti: importa i file JSON “motion path detail data”. Sonno: i file “sample sequence data”.</li><li>Passi: apri SportsHealth-Data.xls con Fogli o Excel, vai al foglio “user sport daily statistics”, salvalo come CSV e importalo.</li></ol>
        <div className="mt-3"><Note>La consegna può richiedere giorni e i nomi dei file cambiano secondo il Paese. Il formato è ricavato da progetti pubblici che leggono questi file: controlla sempre l’anteprima.</Note></div>
        <h3 className="mb-1 mt-4 font-bold">CSV preparato da te</h3><p>Basta una prima riga con i nomi delle colonne:</p><pre className="mt-2 overflow-x-auto rounded-xl bg-sand-50 p-3 text-sm">{'data;passi;distanza_km;calorie;minuti\n02/03/2026;8432;6,1;310;45'}</pre></Card>
      <Card title="Privacy"><p>Nessun account, nessun server, nessuna statistica. Anche la lettura delle foto del menu avviene sul telefono.</p></Card>
    </Page>
  )
}
