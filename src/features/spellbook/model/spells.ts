import index from '../data/index.json'
import lookup from '../data/gendata-spell-source-lookup.json'
import { SOURCE_DEFINITIONS, normalizeSource } from '@/features/catalog/model/sources'
import { renderEntryBlocks, cleanInlineTags } from '@/features/catalog/model/items/resolve-entries'
import { spellFlagFilterEnabled, type Group, type SpellbookState } from './state'

export type School = 'A' | 'C' | 'D' | 'E' | 'I' | 'N' | 'T' | 'V'
export const spellComponentOrder = ['V', 'S', 'M', 'R'] as const

interface RawSpell {
    name: string
    source: string
    page: number
    level: number
    school: School
    meta?: { ritual?: boolean }
    time: { number: number; unit: string; condition?: string; note?: string }[]
    range: { type: string; distance?: { type: string; amount?: number } }
    components: { v?: boolean; s?: boolean; r?: boolean; m?: string | { text: string; cost?: number; consume?: boolean | 'optional' } }
    duration: { type: string; concentration?: boolean; duration?: { type: string; amount: number; upTo?: boolean }; ends?: string[] }[]
    entries: unknown[]
    entriesHigherLevel?: { name: string; entries: unknown[] }[]
}

type ClassGroups = Record<string, Record<string, unknown>>
type ClassLookup = Record<string, Record<string, { class?: ClassGroups; classVariant?: ClassGroups; [key: string]: unknown }>>
const classes: ClassLookup = lookup
const files = import.meta.glob<{ spell: RawSpell[] }>('../data/spells-*.json', { eager: true, import: 'default' })
const editions = new Map(SOURCE_DEFINITIONS.map(entry => [normalizeSource(entry.source), entry.edition]))

function prepare(entry: unknown): unknown {
    if (typeof entry === 'string') {
        // Spell scaling refers to the per-slot increment, not the base roll.
        return entry.replace(/\{@scale(?:damage|dice) [^|}]+\|[^|}]+\|([^}]+)\}/gi, '$1')
            .replace(/\{@quickref ([^}]+)\}/gi, (_, payload: string) => payload.split('|')[4] || payload.split('|')[0])
            .replace(/\{@dice [^|}]+\|([^|}]+)\}/gi, '$1')
    }
    if (Array.isArray(entry)) return entry.map(prepare)
    if (!entry || typeof entry !== 'object') return entry
    if ('by' in entry && 'entries' in entry && Array.isArray(entry.entries)) {
        return prepare([...entry.entries, '— ' + entry.by])
    }
    if ('roll' in entry && entry.roll && typeof entry.roll === 'object') {
        const roll = entry.roll as { exact?: number; min?: number; max?: number }
        return String(roll.exact ?? [roll.min, roll.max].join('–'))
    }
    return Object.fromEntries(Object.entries(entry).map(([key, value]) => [key, prepare(value)]))
}

const seconds: Record<string, number> = { reaction: 1, bonus: 2, action: 6, minute: 60, hour: 3600 }

function normalize(raw: RawSpell) {
    const { name, source, range, duration, time, components } = raw
    const distance = range.distance
    const reach = distance?.amount ? distance.amount + ' ' + distance.type : distance?.type ?? range.type
    const concentration = duration.some(value => value.concentration)
    const ritual = !!raw.meta?.ritual
    const classList = classes[source.toLowerCase()]?.[name.toLowerCase()]
    const material = typeof components.m === 'string' ? { text: components.m } : components.m
    const facets: Record<Group, string[]> = {
        level: [String(raw.level)], school: [raw.school], source: [source],
        edition: [editions.get(normalizeSource(source)) ?? '5e'],
        class: [...new Set([...Object.values(classList?.class ?? {}), ...Object.values(classList?.classVariant ?? {})].flatMap(group => Object.keys(group)))],
        time: time.map(value => value.unit), range: [reach],
        duration: duration.map(value => value.duration?.type ?? value.type),
        components: spellComponentOrder.filter(component => Object.hasOwn(components, component.toLowerCase())),
        concentration: [concentration ? 'yes' : 'no'], ritual: [ritual ? 'yes' : 'no'],
    }
    return {
        ...raw, id: (name + '|' + source).toLowerCase(), facets, concentration, ritual,
        material: material && { ...material, text: cleanInlineTags(material.text) },
        casting: time[0].number * seconds[time[0].unit],
        blocks: renderEntryBlocks(prepare(raw.entries)),
        upgrades: raw.entriesHigherLevel?.map(entry => ({
            cantrip: entry.name === 'Cantrip Upgrade', blocks: renderEntryBlocks(prepare(entry.entries)),
        })),
    }
}

export type Spell = ReturnType<typeof normalize>
export const spells = Object.values(index).flatMap(file => files['../data/' + file].spell.map(normalize))
export const byId = new Map(spells.map(spell => [spell.id, spell]))
export function selectedSpells(ids: string[]) {
    return ids.flatMap(id => byId.get(id) ?? []).sort((a, b) => a.level - b.level || a.id.localeCompare(b.id))
}

export function spellSourceSelection(available: Spell[], state: SpellbookState) {
    const sources = [...new Set(available.map(spell => spell.source))]
    if (state.noSourcesSelected) return { sources, selected: [] as string[] }
    const savedSources = new Set((state.filters.source ?? []).map(normalizeSource))
    const activeSources = sources.filter(source => savedSources.has(normalizeSource(source)))
    const legacyEditions = state.filters.edition ?? []
    const selected = (activeSources.length ? activeSources : sources).filter(source =>
        !legacyEditions.length || legacyEditions.includes(editions.get(normalizeSource(source)) ?? '5e'))
    return { sources, selected }
}

export function searchSpells(available: Spell[], state: SpellbookState, schoolLabel: (value: string) => string) {
    const query = state.search.trim().toLowerCase()
    const selectedSources = new Set(spellSourceSelection(available, state).selected)
    const filters = (Object.entries(state.filters) as [Group, string[]][]).filter(([key]) => key !== 'source' && key !== 'edition')
    return available.filter(spell => selectedSources.has(spell.source) && spell.name.toLowerCase().includes(query) && filters.every(([key, values]) => {
        if (key === 'concentration' || key === 'ritual') return !spellFlagFilterEnabled(values) || spell[key]
        const matches = (value: string) => spell.facets[key].includes(value)
        return !values.length || (key === 'components' ? values.every(matches) : values.some(matches))
    })).sort((a, b) => {
        const order = state.sortKey === 'level' ? a.level - b.level
            : state.sortKey === 'time' ? a.casting - b.casting
            : state.sortKey === 'school' ? schoolLabel(a.school).localeCompare(schoolLabel(b.school))
            : a.name.localeCompare(b.name)
        return (order || a.id.localeCompare(b.id)) * (state.direction === 'asc' ? 1 : -1)
    })
}
