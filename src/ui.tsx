import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react'
import { useNavigate } from 'react-router-dom'
import { dbErrorMessage } from './lib/db'
import { parseDecimal } from './lib/importers'

export const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

type Variant = 'primary' | 'soft' | 'ghost' | 'danger' | 'light'
const V: Record<Variant, string> = {
  primary: 'bg-sage-600 text-white active:bg-sage-700', soft: 'bg-sage-100 text-sage-800 active:bg-sage-200',
  ghost: 'text-sage-700 active:bg-sage-100', danger: 'bg-white text-red-800 border border-red-200 active:bg-red-50', light: 'bg-white text-sage-800 active:bg-sage-50',
}
export function Button({ variant = 'primary', small, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; small?: boolean }) {
  return <button type="button" {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors', small ? 'min-h-10 px-3 text-sm' : 'min-h-12 px-4', V[variant], className)} />
}
export function IconButton({ label, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className={cx('grid size-11 shrink-0 place-items-center rounded-full text-sage-700 active:bg-sage-100', className)}>{children}</button>
}
export const Card = ({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cx('card', className)}>
    {(title || action) && <div className="mb-3 flex min-h-8 items-center justify-between gap-3">{title && <h2 className="text-base font-bold">{title}</h2>}{action}</div>}
    {children}
  </section>
)
export function Page({ title, sub, back, action, children }: { title: string; sub?: string; back?: boolean; action?: ReactNode; children: ReactNode }) {
  const nav = useNavigate()
  return (
    <div className="space-y-4">
      <header className="flex items-start gap-1">
        {back && <IconButton label="Indietro" className="-ml-3 -mt-1" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}><ChevronLeft /></IconButton>}
        <div className="min-w-0 flex-1"><h1 className="text-2xl font-bold tracking-tight">{title}</h1>{sub && <p className="mt-0.5 text-muted">{sub}</p>}</div>
        {action}
      </header>
      {children}
    </div>
  )
}
export function Field({ label, hint, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId()
  return <div className={cx('min-w-0', className)}><label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label><input id={id} className="field" {...p} />{hint && <p className="mt-1 text-sm text-muted">{hint}</p>}</div>
}
/** Numero con virgola italiana. onChange riceve undefined se il campo è vuoto o non valido. */
export function NumField({ label, value, onChange, unit, hint, className, placeholder, min = 0, max = 1e6, integer }: {
  label: string; value?: number; onChange: (n?: number) => void; unit?: string; hint?: string; className?: string; placeholder?: string; min?: number; max?: number; integer?: boolean
}) {
  const id = useId()
  const show = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','))
  const [text, setText] = useState(show(value))
  const parse = (t: string) => { const n = parseDecimal(t); return n === undefined ? undefined : integer ? Math.round(n) : n }
  const last = useRef(value)
  useEffect(() => { if (value !== last.current) { last.current = value; setText(show(value)) } }, [value])
  const n = parse(text), bad = text.trim() !== '' && (n === undefined || n < min || n > max)
  return (
    <div className={cx('min-w-0', className)}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      <div className="relative">
        <input id={id} className={cx('field', unit && 'pr-14', bad && 'border-red-600')} inputMode={integer ? 'numeric' : 'decimal'} autoComplete="off" placeholder={placeholder} value={text} aria-invalid={bad}
          onChange={(e) => { setText(e.target.value); const v = parse(e.target.value); const ok = v !== undefined && v >= min && v <= max ? v : undefined; last.current = ok; onChange(ok) }} />
        {unit && <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-muted">{unit}</span>}
      </div>
      {bad ? <p className="mt-1 text-sm text-red-800">Inserisci un numero tra {show(min)} e {show(max)}.</p> : hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  )
}
export function Select<T extends string>({ label, value, onChange, options, className }: { label: string; value: T | ''; onChange: (v: T) => void; options: [T, string][]; className?: string }) {
  const id = useId()
  return (
    <div className={cx('min-w-0', className)}><label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {value === '' && <option value="" disabled>Scegli…</option>}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select></div>
  )
}
export function Area({ label, ...p }: { label: string; value: string; onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void; rows?: number; placeholder?: string }) {
  const id = useId()
  return <div><label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label><textarea id={id} rows={2} className="field" {...p} /></div>
}
export function Chips<T extends string | number>({ label, value, onChange, options, className }: { label: string; value?: T; onChange: (v: T) => void; options: [T, string][]; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cx('flex flex-wrap gap-2', className)}>
      {options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
        className={cx('min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors', v === value ? 'border-sage-600 bg-sage-600 text-white' : 'border-stone-300 bg-white')}>{l}</button>)}
    </div>
  )
}
export function Scale({ label, value, onChange, low, high }: { label: string; value?: number; onChange: (v?: number) => void; low: string; high: string }) {
  return (
    <fieldset><legend className="mb-1 text-sm font-semibold">{label}</legend>
      <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={value === n} aria-label={`${label}: ${n} su 5`} onClick={() => onChange(value === n ? undefined : n)}
        className={cx('h-11 flex-1 rounded-xl border font-semibold', value === n ? 'border-sage-600 bg-sage-600 text-white' : 'border-stone-300 bg-white')}>{n}</button>)}</div>
      <div className="mt-1 flex justify-between text-sm text-muted"><span>{low}</span><span>{high}</span></div>
    </fieldset>
  )
}
export function Check({ checked, onChange, children, className }: { checked: boolean; onChange: (b: boolean) => void; children: ReactNode; className?: string }) {
  return <label className={cx('flex min-h-11 cursor-pointer items-start gap-3 py-2', className)}><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-sage-600" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span className="min-w-0 flex-1">{children}</span></label>
}
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="rounded-2xl bg-sand-100 px-4 py-6 text-center text-muted"><p>{children}</p>{action && <div className="mt-3">{action}</div>}</div>
)
export const Note = ({ children, tone = 'sand' }: { children: ReactNode; tone?: 'sand' | 'sage' }) => (
  <div className={cx('rounded-xl px-3.5 py-3 text-[15px] leading-snug', tone === 'sand' ? 'bg-sand-100 text-sand-700' : 'bg-sage-50 text-sage-800')}>{children}</div>
)
export const Meter = ({ value, label, dark }: { value: number; label: string; dark?: boolean }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className={cx('h-2 overflow-hidden rounded-full', dark ? 'bg-white/20' : 'bg-sage-100')}>
    <div className={cx('h-full rounded-full transition-[width]', dark ? 'bg-white' : 'bg-sage-500')} style={{ width: `${Math.min(100, value * 100)}%` }} />
  </div>
)
export function Stepper({ label, onPrev, onNext, onReset, resetLabel }: { label: string; onPrev: () => void; onNext: () => void; onReset?: () => void; resetLabel?: string }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-stone-line bg-white px-1 py-0.5">
      <IconButton label="Precedente" onClick={onPrev}><ChevronLeft /></IconButton>
      <div className="text-center"><p className="font-bold" aria-live="polite">{label}</p>{onReset && <button type="button" className="min-h-8 px-2 text-sm font-semibold text-sage-700 underline" onClick={onReset}>{resetLabel}</button>}</div>
      <IconButton label="Successivo" onClick={onNext}><ChevronRight /></IconButton>
    </div>
  )
}

/** <dialog> nativo: gestisce focus, Esc e il gesto "indietro" di Android. */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="flex items-center justify-between gap-2 border-b border-stone-line py-2 pl-5 pr-2"><h2 id={id} className="text-lg font-bold">{title}</h2><IconButton label="Chiudi" onClick={onClose}><X /></IconButton></div>
      <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">{children}</div>
      {footer && <div className="flex gap-2 border-t border-stone-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] [&>*]:flex-1">{footer}</div>}
    </dialog>
  )
}

interface AppUi {
  toast: (msg: string, undo?: () => void) => void
  /** Esegue una scrittura e mostra l'esito; restituisce false in caso di errore. */
  run: (fn: () => Promise<unknown>, ok?: string, undo?: () => Promise<unknown>) => Promise<boolean>
  confirm: (o: { title: string; text: string; yes: string }) => Promise<boolean>
}
const Ctx = createContext<AppUi>(null!)
export const useUi = () => useContext(Ctx)
export function UiProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ id: number; msg: string; undo?: () => void }>()
  const [q, setQ] = useState<{ title: string; text: string; yes: string; done: (b: boolean) => void }>()
  const toast = useCallback((msg: string, undo?: () => void) => setT({ id: Date.now() + Math.random(), msg, undo }), [])
  useEffect(() => { if (!t) return; const h = setTimeout(() => setT(undefined), t.undo ? 6000 : 4000); return () => clearTimeout(h) }, [t])
  const run = useCallback<AppUi['run']>(async (fn, ok, undo) => {
    try { await fn(); if (ok) toast(ok, undo && (() => void run(undo, 'Annullato'))); return true }
    catch (e) { console.error(e); toast(dbErrorMessage(e)); return false }
  }, [toast])
  const confirm = useCallback<AppUi['confirm']>((o) => new Promise((done) => setQ({ ...o, done })), [])
  const v = useMemo(() => ({ toast, run, confirm }), [toast, run, confirm])
  const answer = (b: boolean) => { q?.done(b); setQ(undefined) }
  const pop = useRef<HTMLDivElement>(null)
  // popover: resta visibile anche sopra una finestra modale aperta.
  useEffect(() => { if (t) { const el = pop.current as any; el?.hidePopover?.(); el?.showPopover?.() } }, [t])
  return (
    <Ctx.Provider value={v}>
      {children}
      {q && <Sheet title={q.title} onClose={() => answer(false)} footer={<><Button variant="soft" onClick={() => answer(false)}>Annulla</Button><Button variant="danger" onClick={() => answer(true)}>{q.yes}</Button></>}><p>{q.text}</p></Sheet>}
      <div ref={pop} popover="manual" role="status" className="pointer-events-none inset-x-4 bottom-24 top-auto mx-auto w-auto max-w-md bg-transparent">
        {t && <div className="flex items-center gap-3 rounded-xl bg-sage-900 px-4 py-3 text-white shadow-lg"><span className="flex-1">{t.msg}</span>
          {t.undo && <button type="button" className="pointer-events-auto -my-1 min-h-10 px-1 font-bold underline" onClick={() => { t.undo!(); setT(undefined) }}>Annulla</button>}</div>}
      </div>
    </Ctx.Provider>
  )
}

export function Photo({ blob, alt, className }: { blob: Blob; alt: string; className?: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => { const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u) }, [blob])
  return url ? <img src={url} alt={alt} className={className} /> : null
}
