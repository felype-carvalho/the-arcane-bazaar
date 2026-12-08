export function isPortraitUrl(value: string): boolean {
    if (value.length > 280000) return false
    try {
        const url = new URL(value)
        return /^https?:$/.test(url.protocol) && !url.username && !url.password
    } catch {
        return false
    }
}

export function isPortrait(value: unknown): value is string {
    return typeof value === 'string' && value.length <= 280000 && (
        value === '' || /^data:image\/(png|jpeg|webp);base64,/.test(value) || isPortraitUrl(value)
    )
}
