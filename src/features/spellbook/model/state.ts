export const groups = ['level', 'class', 'school', 'time', 'range', 'duration', 'components', 'concentration', 'ritual', 'source'] as const
export type Group = typeof groups[number] | 'edition'
export type Sort = 'name' | 'level' | 'school' | 'time'
export interface SpellbookState {
    selectedSpellIds: string[]
    filters: Partial<Record<Group, string[]>>
    noSourcesSelected?: true
    search: string
    sortKey: Sort
    direction: 'asc' | 'desc'
    pageSize: number
}

export const initialBook: SpellbookState = {
    selectedSpellIds: [], filters: {}, search: '', sortKey: 'name', direction: 'asc', pageSize: 20,
}

export function spellFlagFilterEnabled(values?: readonly string[]): boolean {
    return values?.length === 1 && values[0] === 'yes'
}

function strings(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(entry => typeof entry === 'string' && entry.length > 0)
        && new Set(value).size === value.length
}

export function validBook(value: unknown): value is SpellbookState {
    if (!value || typeof value !== 'object') return false
    const book = value as SpellbookState
    return Object.keys(book).every(key => (Object.hasOwn(initialBook, key) || key === 'noSourcesSelected'))
        && strings(book.selectedSpellIds) && book.selectedSpellIds.every(id => /^[^|]+\|[\w-]+$/.test(id))
        && typeof book.search === 'string' && ['name', 'level', 'school', 'time'].includes(book.sortKey)
        && ['asc', 'desc'].includes(book.direction) && [10, 20, 50, 100].includes(book.pageSize)
        && (book.noSourcesSelected === undefined || book.noSourcesSelected === true)
        && !!book.filters && typeof book.filters === 'object' && !Array.isArray(book.filters)
        && (!book.noSourcesSelected || !book.filters.source?.length)
        && Object.entries(book.filters).every(([key, values]) => (key === 'edition' || groups.some(group => group === key)) && strings(values))
}
