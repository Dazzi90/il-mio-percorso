// Copia nel progetto i file di Tesseract, così la lettura delle foto non passa da server esterni.
import { cpSync, mkdirSync, existsSync } from 'node:fs'
const out = 'public/tesseract'
mkdirSync(out, { recursive: true })
const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/@tesseract.js-data/ita/4.0.0_best_int/ita.traineddata.gz', 'ita.traineddata.gz'],
  ...['', '-simd', '-relaxedsimd'].map((v) => [
    `node_modules/tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `tesseract-core${v}-lstm.wasm.js`,
  ]),
]
for (const [from, to] of files) {
  if (!existsSync(from)) throw new Error(`File mancante: ${from}`)
  cpSync(from, `${out}/${to}`)
}
