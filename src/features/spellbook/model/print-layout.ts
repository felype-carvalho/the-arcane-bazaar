import type { Spell } from './spells'

export const formats = [[1, 1], [1, 2], [2, 2], [3, 3]] as const
export interface Placement {
    spell: Spell
    column: number
    row: number
    width: number
    height: number
}

export function paginate(cards: { spell: Spell; size: number }[]) {
    const pages: Placement[][] = []
    let page: Placement[] = []
    for (const { spell, size } of cards) {
        const [width, height] = formats[size]
        function fits(column: number, row: number) {
            return column + width <= 3 && row + height <= 3 && page.every(item =>
                item.column + item.width <= column || item.row + item.height <= row ||
                item.column >= column + width || item.row >= row + height)
        }
        let position = 0
        while (position < 9 && !fits(position % 3, Math.floor(position / 3))) position++
        if (position === 9) {
            pages.push(page)
            page = []
            position = 0
        }
        page.push({ spell, width, height, column: position % 3, row: Math.floor(position / 3) })
    }
    if (page.length) pages.push(page)
    return pages
}
