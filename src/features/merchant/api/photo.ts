export async function readPortrait(file: File): Promise<string> {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('portrait')
    const bitmap = await createImageBitmap(file)
    try {
        const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale))
        const context = canvas.getContext('2d')
        if (!context) throw new Error('portrait')
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        for (const quality of [0.85, 0.65, 0.4, 0.2]) {
            const data = canvas.toDataURL('image/webp', quality)
            if (data.length * 0.75 <= 200 * 1024) return data
        }
        throw new Error('portrait')
    } finally { bitmap.close() }
}
