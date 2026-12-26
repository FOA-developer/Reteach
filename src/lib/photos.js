// Shrinks a photo in the browser and returns it ready to send.
export async function shrinkPhoto(file, maxSide = 1500, maxLength = 1_400_000) {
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
    if (data.length < maxLength) return { mediaType: 'image/jpeg', data }
  }
  throw new Error('That photo is too large. Try a closer photo of one page.')
}
