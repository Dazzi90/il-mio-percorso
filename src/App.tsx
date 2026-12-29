import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpenText, ChartNoAxesColumn, Footprints, House, Menu, UtensilsCrossed } from 'lucide-react'
import { lazy, Suspense, useEffect } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { db } from './lib/db'
import { Button, cx } from './ui'
import Home from './pages/Home'
import Diario from './pages/Diario'
import Mensa from './pages/Mensa'
import Attivita from './pages/Attivita'
import Altro from './pages/Altro'
import Setup from './pages/Setup'
import Obiettivo from './pages/Obiettivo'
import Turni from './pages/Turni'
import MenuSettimana from './pages/MenuSettimana'
import Spesa from './pages/Spesa'
import SonnoAcqua from './pages/SonnoAcqua'
import Analisi from './pages/Analisi'
import Porzioni from './pages/Porzioni'
import Impostazioni from './pages/Impostazioni'
import Dati from './pages/Dati'
import Guida from './pages/Guida'
const Progressi = lazy(() => import('./pages/Progressi'))

const TABS = [['/', 'Home', House], ['/diario', 'Diario', BookOpenText], ['/mensa', 'Mensa', UtensilsCrossed], ['/attivita', 'Attività', Footprints], ['/progressi', 'Progressi', ChartNoAxesColumn]] as const

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { scrollTo(0, 0) }, [pathname])
  const profile = useLiveQuery(async () => (await db.profile.get('me')) ?? null)
  const { needRefresh: [fresh, setFresh], updateServiceWorker } = useRegisterSW()

  if (profile === undefined) return null
  if (!profile?.onboarded) return pathname === '/dati' ? <main className="mx-auto max-w-xl p-4"><Dati /></main> : <Setup />
  return (
    <div className="mx-auto max-w-xl pb-28">
      <div className="flex items-center justify-between px-4 pt-[max(.5rem,env(safe-area-inset-top))]">
        <Link to="/" className="flex min-h-11 items-center gap-2 font-bold text-sage-700"><img src="./favicon.svg" alt="" className="size-7" />Il mio percorso</Link>
        <Link to="/altro" aria-label="Menu" className="-mr-2 grid size-11 place-items-center rounded-full text-sage-700 active:bg-sage-100"><Menu /></Link>
      </div>
      {fresh && <div className="mx-4 mt-2 flex items-center gap-3 rounded-xl bg-sage-100 p-3"><span className="flex-1">È pronta una nuova versione. I tuoi dati restano.</span>
        <Button small variant="ghost" onClick={() => setFresh(false)}>Dopo</Button><Button small onClick={() => updateServiceWorker(true)}>Aggiorna</Button></div>}
      <main className="px-4 pt-3">
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<Home />} /><Route path="/diario" element={<Diario />} /><Route path="/mensa" element={<Mensa />} />
            <Route path="/attivita" element={<Attivita />} /><Route path="/progressi" element={<Progressi />} /><Route path="/altro" element={<Altro />} />
            <Route path="/obiettivo" element={<Obiettivo />} /><Route path="/turni" element={<Turni />} /><Route path="/menu" element={<MenuSettimana />} />
            <Route path="/spesa" element={<Spesa />} /><Route path="/sonno-acqua" element={<SonnoAcqua />} /><Route path="/analisi" element={<Analisi />} />
            <Route path="/porzioni" element={<Porzioni />} /><Route path="/impostazioni" element={<Impostazioni />} /><Route path="/dati" element={<Dati />} />
            <Route path="/guida" element={<Guida />} /><Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <nav aria-label="Principale" className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-line bg-white pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-xl">{TABS.map(([to, label, Icon]) => (
          <li key={to} className="flex-1"><NavLink to={to} end className={({ isActive }) => cx('flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold', isActive ? 'text-sage-700' : 'text-muted')}>
            {({ isActive }) => <><span className={cx('grid h-7 w-12 place-items-center rounded-full', isActive && 'bg-sage-100')}><Icon size={21} /></span>{label}</>}</NavLink></li>))}</ul>
      </nav>
    </div>
  )
}
