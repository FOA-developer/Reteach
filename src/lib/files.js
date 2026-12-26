export const MATERIAL_LIMIT = 60_000

// Reads the text out of a PDF in the browser, so large files are never uploaded.
// Stops at a whole page before the limit and reports which pages were used.
export async function readPdf(file, { fromPage = 1, limit = MATERIAL_LIMIT, onProgress = () => {} } = {}) {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  let doc
  try {
    doc = await task.promise
  } catch (err) {
    throw new Error(err?.name === 'PasswordException'
      ? 'This PDF is locked with a password. Save an unlocked copy, or paste the text.'
      : 'We couldn’t open that PDF. Try another copy, or paste the text.')
  }
  try {
    const total = doc.numPages
    let text = ''
    let letters = 0
    let lastPage = fromPage - 1
    for (let n = fromPage; n <= total; n++) {
      onProgress(n, total)
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      const pageText = content.items.map((i) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join('').trim()
      const block = `Page ${n}\n${pageText}\n\n`
      if (text && text.length + block.length > limit) break
      if (block.length > limit) throw new Error(`Page ${n} has too much text to use at once. Please paste the part you need.`)
      text += block
      letters += pageText.replace(/\s/g, '').length
      lastPage = n
    }
    const pages = lastPage - fromPage + 1
    return { text: text.trim(), total, fromPage, lastPage, looksScanned: letters < Math.max(80, pages * 40) }
  } finally {
    await task.destroy()
  }
}

// Shrinks a photo in the browser and returns it ready to send.
export async function shrinkPhoto(file, maxSide = 1500) {
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('We couldn’t open that photo. Please use a JPG or PNG.')
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  for (const quality of [0.8, 0.6, 0.4]) {
    const data = canvas.toDataURL('image/jpeg', quality).split(',')[1]
    if (data.length < 1_400_000) return { mediaType: 'image/jpeg', data }
  }
  throw new Error('That photo is too large. Try a closer photo of one page.')
}
