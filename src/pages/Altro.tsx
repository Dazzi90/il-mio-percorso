import { CalendarDays, ChartPie, ChevronRight, CircleHelp, Database, Moon, Scale, Settings, ShoppingBasket, Target, Utensils } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Page } from '../ui'
const G = [
  ['Ogni settimana', [['/turni', 'Turni', 'Calendario di lavoro, riposi e ferie', CalendarDays], ['/menu', 'Menu settimanale', 'Pasti, quantità e alternative', Utensils], ['/spesa', 'Lista della spesa', 'Calcolata dal menu', ShoppingBasket], ['/analisi', 'Analisi settimanale', 'Cosa funziona e cosa migliorare', ChartPie]]],
  ['Ogni giorno', [['/sonno-acqua', 'Sonno e acqua', 'Ore dormite e idratazione', Moon], ['/porzioni', 'Porzioni e alimenti', 'Grammi, misure di casa, scambi', Scale]]],
  ['Il tuo piano', [['/obiettivo', 'Il mio obiettivo', 'Peso, tempi e fase', Target], ['/impostazioni', 'Profilo e impostazioni', 'Dati, orari, alimenti esclusi', Settings]]],
  ['L’app', [['/dati', 'Dati e backup', 'Esporta, importa, ripristina', Database], ['/guida', 'Guida', 'Installazione su Android e Huawei Health', CircleHelp]]],
] as const
export default function Altro() {
  return <Page title="Menu">{G.map(([t, items]) => (
    <section key={t}><h2 className="mb-2 px-1 text-sm font-bold text-muted">{t}</h2>
      <ul className="card divide-y divide-stone-line p-0">{items.map(([to, l, s, I]) => (
        <li key={to}><Link to={to} className="flex min-h-16 items-center gap-3 px-4 py-2.5"><I className="shrink-0 text-sage-600" /><span className="flex-1"><b className="block font-semibold">{l}</b><span className="text-sm text-muted">{s}</span></span><ChevronRight className="text-stone-400" size={18} /></Link></li>))}</ul>
    </section>))}</Page>
}
