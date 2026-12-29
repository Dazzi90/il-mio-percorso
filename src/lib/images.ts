/** Riduce le foto prima di salvarle: 12 MP diventano ~300 KB, ancora leggibili a schermo intero. */
export async function compress(file: Blob, max = 1800, quality = 0.82): Promise<Blob> {
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) }
  catch { throw new Error('Questo file non è un’immagine leggibile. Prova con una foto JPG o PNG.') }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Impossibile elaborare la foto.'))), 'image/jpeg', quality))
}
