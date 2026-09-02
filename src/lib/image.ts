const MAX_DIMENSION = 1024

/** Read an image file, downscale it if needed, and return a data URL suitable for IndexedDB. */
export async function fileToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not process image')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const isPng = file.type === 'image/png' || file.type === 'image/gif'
  return isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85)
}
