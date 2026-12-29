import type { DayType, Slot } from './types'
import { FOOD, PROTEIN, type Group } from './foods'

export interface MealOption {
  id: string; name: string; slots: Slot[]; days: DayType[]
  ings: [string, number][]
  prep: string; note?: string; minutes: number
  portable?: boolean; sweet?: boolean
}
const M: DayType[] = ['mattina'], A: DayType[] = ['pomeriggio'], R: DayType[] = ['riposo'], ALL: DayType[] = ['mattina', 'pomeriggio', 'riposo']
const o = (id: string, name: string, slots: Slot[], days: DayType[], ings: [string, number][], minutes: number, prep: string, x: Partial<MealOption> = {}): MealOption =>
  ({ id, name, slots, days, ings, minutes, prep, ...x })

export const CATALOG: MealOption[] = [
  // Colazioni
  o('yog-secca', 'Yogurt e frutta secca', ['colazione'], M, [['yogurt', 125], ['fruttasecca', 25]], 1, 'Porta il vasetto e la frutta secca già porzionata in un sacchettino.', { portable: true, note: 'È la tua abitudine delle 06:35.' }),
  o('greco-secca', 'Yogurt greco, avena e frutta secca', ['colazione'], ALL, [['greco', 150], ['avena', 30], ['fruttasecca', 15]], 3, "Mescola tutto la sera prima: l'avena si ammorbidisce da sola.", { portable: true }),
  o('pane-ricotta', 'Pane, ricotta e pomodoro', ['colazione'], ALL, [['pane', 60], ['ricotta', 80], ['pomodori', 100]], 5, "Tosta il pane, spalma la ricotta, aggiungi pomodoro, origano e pepe.", { portable: true }),
  o('pane-uova', 'Pane tostato e uova', ['colazione'], [...A, ...R], [['pane', 60], ['uova', 110], ['olio', 5]], 8, 'Uova strapazzate in padella antiaderente con un cucchiaino di olio.'),
  o('pane-crudo', 'Pane, prosciutto crudo e un frutto', ['colazione'], ALL, [['pane', 60], ['crudo', 40], ['fruttini', 150]], 3, 'Farcisci il pane e tieni il frutto per chiudere.', { portable: true }),
  o('fette-fiocchi', 'Fette biscottate e fiocchi di latte', ['colazione'], [...A, ...R], [['fette', 40], ['fiocchi', 100], ['fruttini', 150]], 3, 'Spalma i fiocchi di latte sulle fette; frutto a parte.'),
  o('latte-avena', 'Latte, avena e frutta', ['colazione'], [...A, ...R], [['latte', 200], ['avena', 40], ['frutta', 150]], 5, "Scalda latte e avena 3 minuti, aggiungi la frutta a pezzi.", { sweet: true }),
  // Spuntini e merende
  o('s-frutta', 'Un frutto', ['spuntino', 'merenda'], ALL, [['frutta', 150]], 1, 'Lavalo prima di uscire.', { portable: true }),
  o('s-cracker-grana', 'Cracker e formaggio stagionato', ['spuntino', 'merenda'], ALL, [['cracker', 30], ['stagionato', 20]], 1, 'Pezzetto di formaggio in un contenitore, un pacchetto di cracker.', { portable: true }),
  o('s-gallette-hummus', 'Gallette e hummus', ['merenda'], ALL, [['gallette', 24], ['hummus', 40], ['carote', 75]], 3, "Usa carote o finocchi a bastoncini per raccogliere l'hummus.", { portable: true }),
  o('s-yogurt', 'Yogurt bianco', ['spuntino', 'merenda'], [...A, ...R], [['yogurt', 125], ['fruttini', 75]], 1, 'Vasetto e un frutto piccolo.', { portable: true }),
  o('s-pane-crudo', 'Mezzo panino con bresaola', ['merenda'], ALL, [['pane', 40], ['crudo', 30]], 3, 'Pane, bresaola o prosciutto crudo, qualche foglia di insalata.', { portable: true }),
  o('s-secca', 'Frutta secca e mandarini', ['spuntino', 'merenda'], ALL, [['fruttasecca', 20], ['fruttini', 150]], 1, 'Frutta secca già porzionata, frutta lavata.', { portable: true }),
  o('s-pane-pomodoro', 'Pane, pomodoro e olio', ['merenda'], [...M, ...R], [['pane', 50], ['pomodori', 100], ['olio', 5]], 3, 'Una fetta di pane con pomodoro, un cucchiaino di olio, origano.'),
  o('s-verdure', 'Finocchi e olive', ['spuntino'], ALL, [['carote', 150], ['olive', 30]], 3, 'Taglia le verdure la sera prima e tienile in frigo.', { portable: true }),
  // Serale, sempre facoltativo
  o('n-yogurt', 'Yogurt bianco', ['serale'], ALL, [['yogurt', 125]], 1, 'Solo se hai fame.'),
  o('n-pane-crudo', 'Fetta di pane e prosciutto crudo', ['serale'], [...A, ...R], [['pane', 40], ['crudo', 25]], 2, 'Utile se la cena al lavoro è stata troppo leggera.'),
  o('n-latte', 'Tazza di latte tiepido', ['serale'], ALL, [['latte', 200]], 2, 'Scalda senza far bollire.'),
  // Pranzi a casa: prima del turno pomeridiano o nei giorni liberi
  o('p-pasta-tonno', 'Pasta con tonno, pomodoro e olive', ['pranzo'], [...A, ...R], [['pasta', 80], ['tonno', 80], ['passata', 100], ['olive', 20], ['olio', 10], ['insalata', 80]], 15, 'Scalda passata, tonno e olive mentre cuoce la pasta. Insalata a parte.'),
  o('p-riso-pollo', 'Riso, pollo e zucchine', ['pranzo'], [...A, ...R], [['riso', 80], ['pollo', 110], ['zucchine', 200], ['olio', 10]], 20, 'Salta pollo a cubetti e zucchine, unisci al riso lessato.'),
  o('p-pasta-ceci', 'Pasta e ceci', ['pranzo'], [...A, ...R], [['pasta', 60], ['ceci', 150], ['passata', 50], ['olio', 10], ['carote', 150]], 20, 'Rosmarino e aglio in padella, ceci e passata, poi la pasta con un mestolo di acqua. Finocchi o carote crude a parte.'),
  o('p-uova-patate', 'Uova, patate e spinaci', ['pranzo'], [...A, ...R], [['uova', 110], ['patate', 250], ['spinaci', 200], ['pane', 40], ['olio', 10]], 25, 'Patate lesse o in friggitrice ad aria, spinaci in padella, uova come preferisci.'),
  o('p-pesce-patate', 'Merluzzo al forno con patate', ['pranzo', 'cena'], [...A, ...R], [['merluzzo', 160], ['patate', 250], ['pomodori', 150], ['pane', 40], ['olio', 10]], 30, 'Tutto in una teglia a 200 °C per 25 minuti con origano e olive se ti piacciono.'),
  o('p-pasta-ricotta', 'Pasta con ricotta e spinaci', ['pranzo'], [...A, ...R], [['pasta', 80], ['ricotta', 100], ['spinaci', 200], ['olio', 5]], 15, 'Allunga la ricotta con acqua di cottura e unisci gli spinaci.'),
  o('p-manzo', 'Fettina di manzo, pane e insalata mista', ['pranzo', 'cena'], [...A, ...R], [['manzo', 110], ['pane', 80], ['insalata', 80], ['pomodori', 150], ['olio', 10]], 10, 'Piastra ben calda, 2 minuti per lato.'),
  o('p-couscous', 'Couscous con ceci e verdure', ['pranzo'], [...A, ...R], [['couscous', 70], ['ceci', 120], ['verdure', 200], ['olio', 10]], 12, 'Il couscous rinviene in 5 minuti con acqua bollente; unisci verdure saltate e ceci.'),
  // Pranzo da portare: alternativa alla mensa
  o('m-panino', 'Panino con pollo e verdure', ['pranzo'], M, [['panino', 80], ['pollo', 100], ['insalata', 80], ['pomodori', 100], ['olio', 5]], 10, 'Cuoci il pollo la sera prima e assembla.', { portable: true, note: 'Alternativa se la mensa non ti convince.' }),
  o('m-insalata-riso', 'Insalata di riso con tonno', ['pranzo'], M, [['riso', 80], ['tonno', 80], ['verdure', 200], ['olio', 10]], 20, 'Preparala la sera prima e tienila in frigo.', { portable: true, note: 'Alternativa se la mensa non ti convince.' }),
  o('m-farro', 'Farro con ceci e pomodori', ['pranzo'], M, [['orzo', 70], ['ceci', 120], ['pomodori', 200], ['olio', 10]], 25, 'Il farro si conserva in frigo 2-3 giorni.', { portable: true, note: 'Alternativa se la mensa non ti convince.' }),
  // Cene dopo il turno di mattina: minestre e risotti
  o('c-minestrone', 'Minestrone con pasta piccola', ['cena'], [...M, ...R], [['minestrone', 250], ['pastina', 40], ['parmigiano', 10], ['olio', 10], ['pane', 40]], 25, 'Verdure surgelate, acqua a filo, 20 minuti; pasta negli ultimi minuti.'),
  o('c-lenticchie', 'Zuppa di lenticchie e orzo', ['cena'], [...M, ...R], [['lenticchie', 50], ['orzo', 40], ['carote', 150], ['passata', 50], ['olio', 10]], 35, 'Tutto in pentola con acqua e alloro. Ne avanza? Si congela bene.'),
  o('c-ris-zucca', 'Risotto alla zucca', ['cena'], [...M, ...R], [['riso', 70], ['zucca', 200], ['parmigiano', 15], ['olio', 10]], 25, 'Zucca a cubetti con il riso dall’inizio, mantecatura con parmigiano.'),
  o('c-ris-funghi', 'Risotto ai funghi', ['cena'], [...M, ...R], [['riso', 70], ['funghi', 150], ['parmigiano', 15], ['olio', 10], ['insalata', 80]], 25, 'Tosta il riso con i funghi, sfuma e cuoci con brodo.'),
  o('c-ris-piselli', 'Risi e bisi', ['cena'], [...M, ...R], [['riso', 60], ['piselli', 150], ['parmigiano', 10], ['olio', 10]], 20, 'Più brodoso di un risotto: riso e piselli insieme nel brodo.'),
  o('c-min-uovo', 'Passato di verdure con uovo e pane', ['cena'], [...M, ...R], [['minestrone', 300], ['uova', 110], ['pane', 60], ['olio', 10]], 25, 'Frulla il minestrone, unisci le uova in camicia o sode.'),
  o('c-min-pollo', 'Minestra di riso e pollo', ['cena'], M, [['riso', 40], ['pollo', 100], ['carote', 150], ['spinaci', 100], ['olio', 10]], 25, 'Pollo a pezzetti nel brodo con carote e spinaci, riso negli ultimi 15 minuti.'),
  o('c-min-pesce', 'Zuppa di merluzzo e pomodoro', ['cena'], [...M, ...R], [['merluzzo', 160], ['passata', 100], ['patate', 200], ['pane', 40], ['olio', 10]], 25, 'Patate a cubetti nella passata allungata, pesce negli ultimi 8 minuti.'),
  o('c-pasta-fagioli', 'Minestra di pasta e fagioli', ['cena'], [...M, ...R], [['pastina', 40], ['ceci', 150], ['minestrone', 150], ['olio', 10]], 25, 'Frulla metà dei fagioli per una crema naturale.'),
  // Cene da portare al lavoro nel turno pomeridiano
  o('w-farro', 'Farro, tonno e pomodori', ['cena'], A, [['orzo', 70], ['tonno', 80], ['pomodori', 200], ['olio', 10]], 25, 'Si mangia freddo o tiepido.', { portable: true }),
  o('w-pollo-patate', 'Pollo, patate e verdure', ['cena'], A, [['pollo', 110], ['patate', 250], ['verdure', 200], ['olio', 10]], 30, 'Una teglia unica al forno: metà a pranzo il giorno dopo, se vuoi.', { portable: true }),
  o('w-panino-uova', 'Panino con frittata di zucchine', ['cena'], A, [['panino', 80], ['uova', 110], ['zucchine', 200], ['olio', 5]], 15, 'Frittata al forno o in padella, buona anche fredda.', { portable: true }),
  o('w-couscous-ceci', 'Couscous, ceci e verdure', ['cena'], A, [['couscous', 60], ['ceci', 120], ['verdure', 200], ['olio', 10]], 12, 'Pronto in 12 minuti, non serve scaldarlo.', { portable: true }),
  o('w-minestrone', 'Minestrone nel thermos con pane e formaggio', ['cena'], A, [['minestrone', 300], ['pane', 80], ['stagionato', 40], ['olio', 10]], 25, 'Scalda il thermos con acqua bollente prima di riempirlo.', { portable: true }),
  o('w-caprese', 'Panino caprese', ['cena'], A, [['panino', 80], ['mozzarella', 100], ['pomodori', 200], ['olio', 5]], 5, 'Asciuga bene la mozzarella. Tieni il pomodoro separato fino al momento di mangiare.', { portable: true }),
  o('w-salmone', 'Riso, salmone e verdure', ['cena'], [...A, ...R], [['riso', 70], ['salmone', 125], ['zucchine', 200], ['olio', 5]], 20, 'Salmone in padella senza olio, è già grasso di suo.', { portable: true }),
]
export const OPTION: Record<string, MealOption> = Object.fromEntries(CATALOG.map((x) => [x.id, x]))

export const optionGroups = (x: MealOption): Group[] =>
  [...new Set(x.ings.filter(([id, g]) => FOOD[id].group !== 'formaggio' || g >= 30).map(([id]) => FOOD[id].group))]
export const optionProtein = (x: MealOption) => optionGroups(x).filter((g) => PROTEIN.includes(g))
export const kcalOf = (ings: [string, number][]) => ings.reduce((s, [id, g]) => s + (FOOD[id].kcal * g) / 100, 0)
