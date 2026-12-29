# Il mio percorso

App web personale (PWA) per alimentazione, turni, attività, sonno e peso. In italiano, senza account, senza server: tutti i dati restano nel browser del telefono (IndexedDB).

## Avvio sul computer

```bash
npm install
npm run dev
```

## Mettere l'app sul telefono

Android installa una PWA solo da un indirizzo **https**. Serve quindi un hosting statico gratuito (Netlify, Cloudflare Pages, GitHub Pages): si pubblica la cartella `dist`, che contiene solo il programma e nessun dato personale.

1. `npm run build`
2. Pubblica `dist` sull'hosting scelto.
3. Sul telefono apri l'indirizzo con Chrome → tre puntini → **Aggiungi a schermata Home** → **Installa**.

I dati sono legati a quell'indirizzo. Se cambi hosting o dominio, fai prima un backup da *Menu → Dati e backup* e ripristinalo sul nuovo indirizzo. Pubblicare una nuova versione allo stesso indirizzo non tocca i dati.

## Test

```bash
npm test
```

```bash
npx playwright install chromium
npm run test:e2e
```

## Struttura

| Percorso | Contenuto |
|---|---|
| `src/lib/db.ts` | Archivio Dexie, unico punto di scrittura (`save`, `remove`) |
| `src/lib/plan.ts`, `catalog.ts`, `foods.ts` | Menu settimanale, ricette, porzioni e scambi |
| `src/lib/goal.ts` | Obiettivo, ritmo, stima energetica e limiti di sicurezza |
| `src/lib/schedule.ts` | Orari della giornata in base al turno |
| `src/lib/analysis.ts` | Analisi settimanale |
| `src/lib/importers.ts`, `backup.ts` | CSV, JSON, file Huawei, backup e ripristino |
| `src/lib/ocr.ts` | Lettura delle foto con Tesseract.js, sul dispositivo |
| `src/pages/` | Schermate |

## Sincronizzazione cloud futura

Ogni record ha un `id` stabile e `updatedAt`; ogni cancellazione lascia una traccia in `deletions`. `changesSince(istante)` restituisce le modifiche da inviare. Un adattatore cloud deve solo trasmetterle e riapplicare quelle ricevute: schermate e logica non cambiano. Oggi nessun dato viene inviato.

## Limiti noti

- Nessun collegamento automatico con Huawei Health. Il formato dei file ufficiali è ricavato da [huawei-health-exporter](https://github.com/ryzwan29/huawei-health-exporter) e [Hitrava](https://github.com/CTHRU/Hitrava) e non è stato provato con un export reale.
- La lettura delle foto è pensata per menu stampati e nitidi; tabelle a più colonne e scrittura a mano vanno corrette o inserite manualmente.
- Le stime energetiche (Mifflin-St Jeor) e i valori degli alimenti sono medie: indicazioni generali, non una dieta prescritta.
