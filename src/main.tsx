import '@fontsource-variable/figtree'
import './index.css'
import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { exportJson, download, fileName } from './lib/backup'
import { Button, UiProvider } from './ui'

class Guard extends Component<{ children: ReactNode }, { err?: Error }> {
  state: { err?: Error } = {}
  static getDerivedStateFromError(err: Error) { return { err } }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <div className="mx-auto max-w-md space-y-4 p-6 pt-16">
        <h1 className="text-2xl font-bold">Qualcosa si è interrotto</h1>
        <p>I tuoi dati sono ancora salvati sul telefono. Ricarica l’app; se succede di nuovo, scarica un backup prima di fare altro.</p>
        <p className="text-sm text-muted">{this.state.err.message}</p>
        <div className="flex gap-2"><Button onClick={() => { location.hash = '/'; location.reload() }}>Ricarica</Button>
          <Button variant="soft" onClick={async () => download(await exportJson(), fileName('backup', 'json'), 'application/json')}>Scarica backup</Button></div>
      </div>
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <StrictMode><Guard><HashRouter><UiProvider><App /></UiProvider></HashRouter></Guard></StrictMode>,
)
