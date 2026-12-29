import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import { useGoal, useNow, useSettings, useWeights } from '../hooks'
import { db } from '../lib/db'
import { addDays, diffDays, fromIso, hm, monthName, num, shortDate, weekStart } from '../lib/dates'
import { progress } from '../lib/goal'
import type { Weight } from '../lib/types'
import { Button, Card, Chips, Empty, Meter, Page } from '../ui'
import { WeightForm } from './WeightForm'

const C = '#3F8A5F', SOFT = '#a8cdb6', GRID = '#e7e8e3', TXT = '#626b63'
const axis = { tick: { fill: TXT, fontSize: 12 }, tickLine: false, axisLine: false } as const
const tip = { contentStyle: { borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 14, color: '#26302a' }, itemStyle: { color: '#26302a' }, isAnimationActive: false }
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
function Chart({ title, note, children, head, rows, empty, ok }: { title: string; note?: string; children: ReactElement; head: string[]; rows: (string | number)[][]; empty: string; ok: boolean }) {
  return <Card title={title}>{ok ? <><div className="-ml-2 h-56" role="img" aria-label={`Grafico: ${title}. I valori sono nella tabella sotto.`}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>{note && <p className="mt-2 text-sm text-muted">{note}</p>}
    <details className="mt-1"><summary className="min-h-10 py-2 text-sm font-semibold text-sage-700">Vedi i numeri</summary><table className="w-full text-left text-sm"><thead><tr className="text-muted">{head.map((h) => <th key={h} className="py-1">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i} className="border-t border-stone-line">{r.map((c, j) => <td key={j} className="py-1.5">{c}</td>)}</tr>)}</tbody></table></details></> : <Empty>{empty}</Empty>}</Card>
}
export default function Progressi() {
  const now = useNow(), goal = useGoal(), settings = useSettings(), weights = useWeights()
  const [range, setRange] = useState(30), [form, setForm] = useState<{ old?: Weight }>()
  const from = addDays(now.date, -range + 1)
  const acts = useLiveQuery(() => db.activities.where('date').between(addDays(from, -6), now.date, true, true).toArray(), [from, now.date])
  const sleep = useLiveQuery(() => db.sleep.where('date').between(from, now.date, true, true).toArray(), [from, now.date])
  if (!weights || !acts || !sleep) return null
  const last = weights.at(-1)
  const group = (key: (w: Weight) => string) => { const m = new Map<string, number[]>(); for (const w of weights) m.set(key(w), [...(m.get(key(w)) ?? []), w.kg]); return [...m].map(([k, v]) => ({ k, kg: Math.round(mean(v) * 10) / 10 })) }
  const weekly = group((w) => weekStart(w.date)).slice(-26).map((x) => ({ ...x, t: fromIso(x.k).getTime() })), monthly = group((w) => w.date.slice(0, 7) + '-01').slice(-12).map((x) => ({ ...x, label: monthName(x.k).slice(0, 3) }))
  const days = Array.from({ length: range }, (_, i) => addDays(from, i))
  const steps = days.map((d) => {
    const win = acts.filter((a) => a.steps !== undefined && a.date <= d && a.date > addDays(d, -7)).map((a) => a.steps!)
    return { d, label: shortDate(d), passi: acts.find((a) => a.date === d)?.steps, media: win.length >= 3 ? Math.round(mean(win)) : undefined }
  })
  const withSteps = steps.filter((s) => s.passi !== undefined)
  const nights = days.map((d) => ({ d, label: shortDate(d), ore: sleep.find((s) => s.date === d)?.hours })), slept = nights.filter((n) => n.ore !== undefined)
  const dom = (v: number[]): [number, number] => [Math.floor(Math.min(...v) - 1), Math.ceil(Math.max(...v) + 1)]
  const target = goal?.targetWeight, p = goal && last && goal.type === 'dimagrimento' ? progress(goal, last.kg) : undefined
  const wv = weekly.map((w) => w.kg)
  const kg = (v: unknown) => `${num(Number(v), 1)} kg`
  return (
    <Page title="Progressi" action={<Button small onClick={() => setForm({})}><Plus size={18} />Peso</Button>}>
      {goal && last && <Card title="Verso l’obiettivo"><p><b className="text-3xl">{num(last.kg, 1)} kg</b> <span className="text-muted">ultimo peso</span></p>
        {p !== undefined ? <><div className="my-3"><Meter value={p} label="Progresso verso l’obiettivo" /></div><div className="flex justify-between text-sm text-muted"><span>Partenza {num(goal.startWeight, 1)} kg</span><span>Meta {num(goal.targetWeight, 1)} kg</span></div>
          <p className="mt-2">{goal.startWeight > last.kg ? `Hai perso ${num(goal.startWeight - last.kg, 1)} kg in ${Math.max(1, Math.round(diffDays(goal.startDate, last.date) / 7))} settimane.` : 'Il percorso è appena iniziato: conta la tendenza di più settimane.'}</p></>
          : <p className="mt-1 text-muted">Mantenimento intorno a {num(goal.targetWeight, 1)} kg.</p>}</Card>}
      <Chart title="Peso, settimana per settimana" ok={weekly.length >= 2} empty="Servono pesate in almeno due settimane diverse." note="Media delle pesate di ogni settimana. Piccole salite e discese sono normali." head={['Settimana dal', 'Peso medio']} rows={[...weekly].reverse().map((w) => [shortDate(w.k), kg(w.kg)])}>
        <LineChart data={weekly} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke={GRID} /><XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} ticks={weekly.filter((_, i) => i % Math.ceil(weekly.length / 5) === 0).map((w) => w.t)} tickFormatter={(t) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} {...axis} /><YAxis width={40} domain={dom(target ? [...wv, target] : wv)} allowDecimals={false} {...axis} />
          <Tooltip {...tip} formatter={(v) => [kg(v), 'Peso medio']} labelFormatter={(t) => `Settimana dal ${new Date(Number(t)).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`} />{target && <ReferenceLine y={target} stroke={TXT} strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `Meta ${num(target, 1)} kg`, position: 'insideBottomLeft', fill: TXT, fontSize: 12 }} />}
          <Line dataKey="kg" stroke={C} strokeWidth={2} dot={{ r: 4, fill: C, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} /></LineChart></Chart>
      <Chart title="Peso medio mensile" ok={monthly.length >= 2} empty="Comparirà dal secondo mese di pesate." head={['Mese', 'Peso medio']} rows={[...monthly].reverse().map((m) => [monthName(m.k), kg(m.kg)])}>
        <LineChart data={monthly} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke={GRID} /><XAxis dataKey="label" padding={{ left: 20, right: 20 }} {...axis} /><YAxis width={40} domain={dom(monthly.map((m) => m.kg))} allowDecimals={false} {...axis} /><Tooltip {...tip} formatter={(v) => [kg(v), 'Peso medio']} /><Line dataKey="kg" stroke={C} strokeWidth={2} dot={{ r: 4, fill: C, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} /></LineChart></Chart>
      {weights.length > 0 && <Card title="Pesate"><ul className="divide-y divide-stone-line">{[...weights].reverse().slice(0, 8).map((w) => <li key={w.id}><button type="button" className="flex min-h-11 w-full items-center justify-between" aria-label={`Modifica peso del ${shortDate(w.date)}`} onClick={() => setForm({ old: w })}><span className="text-muted">{shortDate(w.date)}</span><b className="font-semibold">{num(w.kg, 1)} kg</b></button></li>)}</ul></Card>}
      <Chips label="Periodo" value={range} onChange={setRange} options={[[7, '7 giorni'], [30, '30 giorni'], [90, '90 giorni']]} />
      <Chart title="Passi al giorno" ok={withSteps.length >= 1} empty="Nessun passo registrato in questo periodo." note={`Media del periodo: ${withSteps.length ? num(mean(withSteps.map((s) => s.passi!))) : '–'} passi, su ${withSteps.length} ${withSteps.length === 1 ? 'giorno registrato' : 'giorni registrati'}.`} head={['Giorno', 'Passi', 'Media 7 giorni']} rows={[...withSteps].reverse().map((s) => [s.label, num(s.passi!), s.media ? num(s.media) : '–'])}>
        <ComposedChart data={steps} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke={GRID} /><XAxis dataKey="label" minTickGap={28} {...axis} /><YAxis width={48} tickFormatter={(v) => num(v)} domain={[0, (m: number) => Math.ceil(Math.max(m, settings.stepTarget) / 4000) * 4000]} {...axis} /><Tooltip {...tip} formatter={(v, n) => [num(Number(v)), n === 'passi' ? 'Passi' : 'Media 7 giorni']} />
          <Bar dataKey="passi" fill={SOFT} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} /><ReferenceLine y={settings.stepTarget} stroke={TXT} strokeWidth={1.5} strokeDasharray="6 4" /><Line dataKey="media" stroke={C} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} /></ComposedChart></Chart>
      {withSteps.length > 0 && <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm text-muted"><span className="flex items-center gap-1.5"><i className="size-3 rounded-sm" style={{ background: SOFT }} />Passi</span><span className="flex items-center gap-1.5"><i className="h-0.5 w-4" style={{ background: C }} />Media 7 giorni</span><span className="flex items-center gap-1.5"><i className="w-4 border-t-2 border-dashed" style={{ borderColor: TXT }} />Riferimento {num(settings.stepTarget)}</span></div>}
      <Chart title="Ore di sonno" ok={slept.length >= 1} empty="Nessuna notte registrata in questo periodo." note={slept.length ? `Media: ${hm(mean(slept.map((s) => s.ore!)))} su ${slept.length} ${slept.length === 1 ? 'notte' : 'notti'}.` : undefined} head={['Risveglio', 'Ore']} rows={[...slept].reverse().map((s) => [s.label, hm(s.ore!)])}>
        <BarChart data={nights} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke={GRID} /><XAxis dataKey="label" minTickGap={28} {...axis} /><YAxis width={32} domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} allowDataOverflow={false} {...axis} /><Tooltip {...tip} formatter={(v) => [hm(Number(v)), 'Sonno']} /><Bar dataKey="ore" fill={C} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></Chart>
      <Link to="/analisi" className="flex min-h-12 items-center justify-center rounded-xl bg-sage-100 font-semibold text-sage-800">Vai all’analisi settimanale</Link>
      {form && <WeightForm old={form.old} onClose={() => setForm(undefined)} />}
    </Page>
  )
}
