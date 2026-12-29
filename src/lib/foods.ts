// Tabella di riferimento, non dati personali. Porzioni in linea con le porzioni standard LARN (SINU);
// i valori energetici sono medie arrotondate e servono solo a proporzionare il piano.
export type Group = 'cereali' | 'patate' | 'carne' | 'pesce' | 'uova' | 'legumi' | 'formaggio' | 'yogurt' | 'verdura' | 'frutta' | 'frutta secca' | 'condimenti'
export type Dept = 'Ortofrutta' | 'Pane e cereali' | 'Carne, pesce e uova' | 'Latte e formaggi' | 'Dispensa' | 'Surgelati'

export interface Food {
  id: string; name: string; group: Group; dept: Dept
  kcal: number // per 100 g, nello stato indicato
  portion: number
  state: '' | 'crudo'
  /** Peso cotto ≈ peso crudo × cooked */
  cooked?: number
  /** [grammi, singolare, plurale] */
  home: [number, string, string]
  /** Alimento venduto a pezzi: la quantità resta un multiplo del pezzo. */
  piece?: boolean
  swap?: 'carboidrati' | 'proteine' | 'pane' | 'verdura' | 'frutta' | 'latticini'
}
const F = (id: string, name: string, group: Group, dept: Dept, kcal: number, portion: number, state: '' | 'crudo', home: [number, string, string], x: Partial<Food> = {}): Food =>
  ({ id, name, group, dept, kcal, portion, state, home, ...x })

const O: Dept = 'Ortofrutta', P: Dept = 'Pane e cereali', C: Dept = 'Carne, pesce e uova', L: Dept = 'Latte e formaggi', D: Dept = 'Dispensa', S: Dept = 'Surgelati'
export const FOODS: Food[] = [
  F('pasta', 'Pasta', 'cereali', P, 353, 80, 'crudo', [80, 'piatto medio', 'piatti medi'], { cooked: 2.2, swap: 'carboidrati' }),
  F('pastina', 'Pasta piccola da minestra', 'cereali', P, 353, 40, 'crudo', [10, 'cucchiaio', 'cucchiai'], { cooked: 2.5 }),
  F('riso', 'Riso', 'cereali', P, 345, 80, 'crudo', [20, 'cucchiaio colmo', 'cucchiai colmi'], { cooked: 2.6, swap: 'carboidrati' }),
  F('orzo', 'Orzo o farro', 'cereali', P, 340, 80, 'crudo', [20, 'cucchiaio colmo', 'cucchiai colmi'], { cooked: 2.5, swap: 'carboidrati' }),
  F('couscous', 'Couscous', 'cereali', P, 360, 80, 'crudo', [15, 'cucchiaio', 'cucchiai'], { cooked: 2.4, swap: 'carboidrati' }),
  F('pane', 'Pane', 'cereali', P, 260, 50, '', [50, 'fetta media', 'fette medie'], { swap: 'pane' }),
  F('panino', 'Pane per panino', 'cereali', P, 265, 80, '', [80, 'panino', 'panini'], {}),
  F('fette', 'Fette biscottate integrali', 'cereali', P, 390, 30, '', [10, 'fetta', 'fette'], { swap: 'pane', piece: true }),
  F('cracker', 'Cracker integrali', 'cereali', P, 430, 30, '', [30, 'pacchetto', 'pacchetti'], { swap: 'pane' }),
  F('gallette', 'Gallette di mais o riso', 'cereali', P, 380, 24, '', [8, 'galletta', 'gallette'], { swap: 'pane', piece: true }),
  F('avena', "Fiocchi d'avena", 'cereali', P, 375, 40, 'crudo', [10, 'cucchiaio', 'cucchiai'], {}),
  F('patate', 'Patate', 'patate', O, 80, 200, 'crudo', [100, 'patata piccola', 'patate piccole'], { swap: 'carboidrati' }),
  F('pollo', 'Petto di pollo o tacchino', 'carne', C, 105, 110, 'crudo', [110, 'fetta grande', 'fette grandi'], { cooked: 0.72, swap: 'proteine' }),
  F('manzo', 'Carne magra di manzo', 'carne', C, 125, 100, 'crudo', [100, 'fettina', 'fettine'], { cooked: 0.7, swap: 'proteine' }),
  F('crudo', 'Prosciutto crudo o bresaola', 'carne', C, 190, 50, '', [12.5, 'fetta', 'fette'], {}),
  F('merluzzo', 'Merluzzo o platessa', 'pesce', S, 75, 160, 'crudo', [160, 'filetto', 'filetti'], { cooked: 0.8, swap: 'proteine' }),
  F('salmone', 'Salmone', 'pesce', C, 190, 125, 'crudo', [125, 'trancio', 'tranci'], { cooked: 0.8, swap: 'proteine' }),
  F('tonno', 'Tonno al naturale sgocciolato', 'pesce', D, 105, 80, '', [80, 'scatoletta grande', 'scatolette grandi'], {}),
  F('uova', 'Uova', 'uova', C, 130, 110, '', [55, 'uovo', 'uova'], { piece: true, swap: 'proteine' }),
  F('ceci', 'Ceci o fagioli già cotti', 'legumi', D, 115, 150, '', [50, 'mestolino', 'mestolini'], { swap: 'proteine' }),
  F('lenticchie', 'Lenticchie secche', 'legumi', D, 320, 50, 'crudo', [12.5, 'cucchiaio', 'cucchiai'], { cooked: 2.6 }),
  F('piselli', 'Piselli', 'legumi', S, 75, 150, 'crudo', [50, 'mestolino', 'mestolini'], { swap: 'proteine' }),
  F('hummus', 'Hummus', 'legumi', L, 240, 40, '', [20, 'cucchiaio', 'cucchiai'], {}),
  F('ricotta', 'Ricotta', 'formaggio', L, 150, 100, '', [25, 'cucchiaio', 'cucchiai'], { swap: 'latticini' }),
  F('mozzarella', 'Mozzarella', 'formaggio', L, 250, 100, '', [125, 'mozzarella', 'mozzarelle'], { swap: 'latticini' }),
  F('fiocchi', 'Fiocchi di latte', 'formaggio', L, 100, 150, '', [150, 'vasetto', 'vasetti'], { swap: 'latticini' }),
  F('stagionato', 'Formaggio stagionato', 'formaggio', L, 390, 40, '', [20, 'pezzetto', 'pezzetti'], {}),
  F('parmigiano', 'Parmigiano grattugiato', 'formaggio', L, 390, 10, '', [5, 'cucchiaino', 'cucchiaini'], {}),
  F('yogurt', 'Yogurt bianco', 'yogurt', L, 62, 125, '', [125, 'vasetto', 'vasetti'], { piece: true }),
  F('greco', 'Yogurt greco bianco', 'yogurt', L, 75, 150, '', [150, 'vasetto', 'vasetti'], { piece: true }),
  F('latte', 'Latte parzialmente scremato', 'yogurt', L, 47, 200, '', [200, 'tazza', 'tazze'], {}),
  F('verdure', 'Verdure di stagione', 'verdura', O, 25, 200, 'crudo', [200, 'piatto', 'piatti'], { swap: 'verdura' }),
  F('minestrone', 'Verdure miste per minestrone', 'verdura', S, 35, 250, 'crudo', [125, 'tazza', 'tazze'], {}),
  F('zucchine', 'Zucchine', 'verdura', O, 16, 200, 'crudo', [200, 'zucchina grande', 'zucchine grandi'], { swap: 'verdura' }),
  F('zucca', 'Zucca', 'verdura', O, 26, 200, 'crudo', [100, 'fetta', 'fette'], { swap: 'verdura' }),
  F('spinaci', 'Spinaci o bietole', 'verdura', S, 28, 200, 'crudo', [200, 'piatto', 'piatti'], { swap: 'verdura' }),
  F('pomodori', 'Pomodori', 'verdura', O, 19, 200, 'crudo', [100, 'pomodoro', 'pomodori'], { swap: 'verdura' }),
  F('insalata', 'Insalata', 'verdura', O, 19, 80, 'crudo', [80, 'ciotola', 'ciotole'], {}),
  F('carote', 'Carote o finocchi', 'verdura', O, 30, 150, 'crudo', [75, 'pezzo', 'pezzi'], { swap: 'verdura' }),
  F('funghi', 'Funghi', 'verdura', O, 25, 150, 'crudo', [75, 'manciata', 'manciate'], { swap: 'verdura' }),
  F('passata', 'Passata di pomodoro', 'verdura', D, 35, 100, '', [100, 'mestolo', 'mestoli'], {}),
  F('frutta', 'Frutta fresca di stagione', 'frutta', O, 50, 150, 'crudo', [150, 'frutto medio', 'frutti medi'], { swap: 'frutta' }),
  F('fruttini', 'Mandarini, kiwi o prugne', 'frutta', O, 50, 150, 'crudo', [75, 'frutto piccolo', 'frutti piccoli'], { swap: 'frutta' }),
  F('fruttasecca', 'Frutta secca non salata', 'frutta secca', D, 610, 25, '', [25, 'manciata', 'manciate'], {}),
  F('olio', "Olio extravergine d'oliva", 'condimenti', D, 899, 10, '', [5, 'cucchiaino', 'cucchiaini'], {}),
  F('olive', 'Olive', 'condimenti', D, 150, 30, '', [4, 'oliva', 'olive'], {}),
]
export const FOOD: Record<string, Food> = Object.fromEntries(FOODS.map((f) => [f.id, f]))

const half = (n: number) => { const i = Math.floor(n); return n % 1 ? (i ? `${i} ½` : '½') : String(i) }
export function household(f: Food, g: number): string {
  const [unit, one, many] = f.home
  const n = Math.max(0.5, Math.round((g / unit) * 2) / 2)
  return `${half(n)} ${n > 1 ? many : one}`
}
/** "80 g a crudo (circa 175 g da cotto)" */
export function quantity(f: Food, g: number): string {
  if (f.id === 'uova') return `${Math.round(g / 55)} ${Math.round(g / 55) === 1 ? 'uovo' : 'uova'}`
  return `${g} g${f.state ? ' a crudo' : ''}${f.cooked ? ` (circa ${Math.round((g * f.cooked) / 5) * 5} g da cotto)` : ''}`
}
export function roundQty(f: Food, g: number): number {
  if (f.piece) return Math.max(1, Math.round(g / f.home[0])) * f.home[0]
  const step = g >= 100 ? 10 : 5
  return Math.max(step, Math.round(g / step) * step)
}
/** Alimenti intercambiabili con quantità equivalenti, in proporzione alla porzione standard. */
export function swaps(id: string, g: number, excluded: string[] = []): { food: Food; g: number }[] {
  const f = FOOD[id]
  if (!f?.swap) return []
  return FOODS.filter((x) => x.swap === f.swap && x.id !== id && !excluded.includes(x.id))
    .map((x) => ({ food: x, g: roundQty(x, (g / f.portion) * x.portion) }))
}

/** Gruppi alimentari dedotti dal nome di un piatto. Solo parole riconosciute: altrimenti lista vuota. */
const WORDS: [Group, RegExp][] = [
  ['cereali', /\b(past[ae]|pastina|spaghett\w*|penne|fusill\w*|rigaton\w*|lasagn\w*|gnocch\w*|tagliatell\w*|orecchiett\w*|farfall\w*|maccheron\w*|tortell\w*|raviol\w*|ris[oi]|risott\w*|orzo|farro|cous ?cous|couscous|polenta|pane|panino|pizza|focaccia|cracker\w*|gallett\w*|fette biscottate|biscott\w*|avena|cereal\w*|crostata|torta|piadina)\b/i],
  ['patate', /\b(patat\w*|pur[eèé]|gnocch\w*)(?![\wàèéìòù])/i],
  ['carne', /\b(carne|pollo|tacchino|manzo|vitello|maiale|arista|lonza|bistecc\w*|hamburger|svizzer\w*|polpett\w*|arrosto|scaloppin\w*|spezzatino|salsicc\w*|prosciutto|bresaola|ragù|ragu|bolognese|cotolett\w*|fettin\w*|roast ?beef|speck|salame|mortadella|wurstel|coniglio|carbonara|amatriciana)(?![\wàèéìòù])/i],
  ['pesce', /\b(pesce|merluzzo|platessa|salmone|tonno|sogliola|orata|branzino|nasello|baccal[aà]|sepp\w*|calamar\w*|gamber\w*|cozze|vongole|sgombro|trota|pesce spada|bastoncini|acciugh\w*|alici|totani|polpo)(?![\wàèéìòù])/i],
  ['uova', /\b(uov[ao]|frittat\w*|omelette|carbonara)\b/i],
  ['legumi', /\b(ceci|fagiol[io]|lenticchi\w*|pisell\w*|fave|legumi|hummus|farinata|soia|edamame)\b/i],
  ['formaggio', /\b(formagg\w*|mozzarell\w*|ricotta|caprese|parmigian\w*|grana|stracchino|scamorz\w*|provol\w*|fiocchi di latte|feta|crescenza|primo ?sale|asiago|pizza|lasagn\w*|cacio)\b/i],
  ['yogurt', /\b(yogurt|latte|kefir|budino)\b/i],
  ['verdura', /\b(verdur\w*|insalat\w*|zucchin\w*|carot\w*|spinac\w*|biet\w*|pomodor\w*|finocch\w*|broccol\w*|cavol\w*|fagiolini|melanzan\w*|peperon\w*|zucca|funghi|radicchio|minestron\w*|passato|caprese|cicori\w*|asparag\w*|carciof\w*|verza|caponata|ratatouille|passata|minestra)(?![\wàèéìòù])/i],
  ['frutta', /\b(frutt[ao]|mel[ae]|per[ae]|banan\w*|aranc\w*|mandarin\w*|kiwi|uva|pesc[ah]e?|fragol\w*|albicocc\w*|prugn\w*|macedonia|ananas|melone|anguria|cilieg\w*|clementin\w*)\b/i],
  ['frutta secca', /\b(frutta secca|noci|mandorle|nocciole|pistacchi|anacardi)\b/i],
]
export function groupsOf(name: string): Group[] {
  const g = WORDS.filter(([, re]) => re.test(name)).map(([k]) => k)
  // Il sugo di pomodoro sulla pasta non è una porzione di verdura.
  if (g.includes('cereali') && g.includes('verdura') && !WORDS.find(([k]) => k === 'verdura')![1].test(name.replace(/pomodor\w*|passata/gi, ''))) g.splice(g.indexOf('verdura'), 1)
  // "frutta secca" non è frutta fresca; "fagiolini" sono verdura (la regex sui fagioli non li prende).
  return g.includes('frutta secca') && !/fresca|macedonia/i.test(name) ? g.filter((x) => x !== 'frutta') : g
}
export const PROTEIN: Group[] = ['carne', 'pesce', 'uova', 'legumi', 'formaggio']
