import { useMemo } from 'react'
import { useInterfaceTranslation } from '@/app/i18n'
import { Checkbox } from '@/components/ui/Checkbox'
import { FilterDisclosure } from '@/components/ui/FilterDisclosure'
import { FilterSidebar } from '@/components/ui/FilterSidebar'
import { SourceFilterSection } from '@/features/catalog/components/filters/SourceFilterSection'
import { groups, spellFlagFilterEnabled, type Group, type SpellbookState } from '../model/state'
import { SchoolBadge } from './SpellCard'
import { SpellFilterMultiSelect } from './SpellFilterMultiSelect'
import { spellComponentOrder, spellSourceSelection, type School, type Spell } from '../model/spells'
import { useSpellLabels } from '../model/presentation'

const primaryGroups = ['level', 'school'] as const
const descriptionGroups = ['time', 'range', 'duration', 'components'] as const
const spellFlagGroups = ['concentration', 'ritual'] as const

const durationOrder = ['instant', 'round', 'minute', 'hour', 'day', 'permanent', 'special']
const durationRank = new Map(durationOrder.map((value, index) => [value, index]))
const componentRank = new Map<string, number>(spellComponentOrder.map((value, index) => [value, index]))

type OptionGroup = typeof primaryGroups[number] | typeof descriptionGroups[number] | 'class'

function rangeInFeet(value: string) {
    const distance = /^(\d+(?:\.\d+)?) (feet|miles)$/.exec(value)
    return distance ? Number(distance[1]) * (distance[2] === 'miles' ? 5280 : 1) : -1
}

interface SpellFiltersProps {
    available: Spell[]
    book: SpellbookState
    change: (next: Partial<SpellbookState>) => void
    onClose?: () => void
}

export function SpellFilters({ available, book, change, onClose }: SpellFiltersProps) {
    const { t, language } = useInterfaceTranslation()
    const { label, level, measure } = useSpellLabels()
    const options = useMemo(() => new Map(groups.map(group => [
        group, [...new Set(available.flatMap(spell => spell.facets[group]))],
    ])), [available])
    const { sources, selected: selectedSources } = spellSourceSelection(available, book)
    const collator = new Intl.Collator(language, { numeric: true, sensitivity: 'base' })

    function toggle(group: OptionGroup, value: string) {
        const selected = book.filters[group] ?? []
        const next = !value ? [] : selected.includes(value) ? selected.filter(item => item !== value) : [...selected, value]
        setOptions(group, next)
    }

    function setOptions(group: Group, selection: string[]) {
        change({ filters: { ...book.filters, [group]: selection } })
    }

    function setSources(selection: string[]) {
        const filters = { ...book.filters, source: selection.length === sources.length ? [] : selection }
        delete filters.edition
        change({
            filters,
            noSourcesSelected: selection.length === 0 ? true : undefined,
        })
    }

    function toggleSource(source: string) {
        setSources(selectedSources.includes(source) ? selectedSources.filter(code => code !== source) : [...selectedSources, source])
    }

    function toggleEdition(editionSources: readonly string[], checked: boolean) {
        const selection = new Set(selectedSources)
        for (const source of editionSources) {
            if (checked) selection.add(source)
            else selection.delete(source)
        }
        setSources([...selection])
    }

    function optionLabel(group: OptionGroup, value: string) {
        if (group === 'level' && /^[0-9]$/.test(value)) return level(Number(value))
        if (group === 'components') return value
        return measure(label(value))
    }

    function renderOptions(group: OptionGroup) {
        const availableOptions = options.get(group) ?? []
        const selected = book.filters[group] ?? []
        const rank = group === 'duration' ? durationRank : group === 'components' ? componentRank : undefined
        const values = [...new Set([...availableOptions, ...selected])].sort((left, right) => {
            if (group === 'level') return Number(left) - Number(right)
            if (rank) {
                const rankDifference = (rank.get(left) ?? rank.size) - (rank.get(right) ?? rank.size)
                if (rankDifference) return rankDifference
            }
            if (group === 'range') {
                const distanceOrder = rangeInFeet(left) - rangeInFeet(right)
                if (distanceOrder) return distanceOrder
            }
            return collator.compare(optionLabel(group, left), optionLabel(group, right))
        })
        if (group === 'level' || group === 'time' || group === 'range' || group === 'duration') {
            return <SpellFilterMultiSelect label={label(group)} selected={selected} onChange={selection => setOptions(group, selection)}
                options={values.map(value => ({ value, label: optionLabel(group, value) }))} />
        }

        if (group === 'components') {
            return (
                <div className="flex flex-wrap gap-x-3 gap-y-2">
                    {values.map(value => (
                        <label key={value} className="flex cursor-pointer items-center gap-1.5 text-xs text-cream">
                            <Checkbox checked={selected.includes(value)} onChange={() => toggle(group, value)} />
                            {optionLabel(group, value)}
                        </label>
                    ))}
                </div>
            )
        }

        return (
            <div className="flex flex-wrap gap-2">
                <button type="button" className="category-chip" aria-pressed={!selected.length} onClick={() => toggle(group, '')}>{t('common.all')}</button>
                {values.map(value => (
                    <button key={value} type="button" className="category-chip" aria-pressed={selected.includes(value)} onClick={() => toggle(group, value)}>
                        {group === 'school' && availableOptions.includes(value) && <SchoolBadge school={value as School} iconOnly />}
                        {optionLabel(group, value)}
                    </button>
                ))}
            </div>
        )
    }

    return (
        <FilterSidebar
            regionLabel={t('spell.filtersRegion')}
            searchLabel={t('spell.searchLabel')}
            placeholder={label('search')}
            search={book.search}
            onSearch={search => change({ search })}
            onClear={() => change({ filters: {}, noSourcesSelected: undefined, search: '' })}
            onClose={onClose}
            searchable
        >
            {primaryGroups.map(group => (
                <FilterDisclosure key={group} title={label(group)} defaultOpen contentClassName="mt-3">
                    {renderOptions(group)}
                </FilterDisclosure>
            ))}
            <FilterDisclosure title={t('spell.description')} contentClassName="mt-3 space-y-3">
                {descriptionGroups.map(group => (
                    <fieldset key={group} className="min-w-0">
                        <legend className="mb-1.5 text-xs font-semibold text-gold-bright">{label(group)}</legend>
                        {renderOptions(group)}
                    </fieldset>
                ))}
                <div className="flex items-center gap-4">
                    {spellFlagGroups.map(group => (
                        <label key={group} className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-cream">
                            <span>{label(group)}</span>
                            <Checkbox checked={spellFlagFilterEnabled(book.filters[group])}
                                onChange={event => setOptions(group, event.currentTarget.checked ? ['yes'] : [])} />
                        </label>
                    ))}
                </div>
            </FilterDisclosure>
            <FilterDisclosure title={label('class')} contentClassName="mt-3">
                {renderOptions('class')}
            </FilterDisclosure>
            <SourceFilterSection options={sources} selected={selectedSources}
                noSourcesSelected={selectedSources.length === 0 ? true : undefined} onSelect={toggleSource}
                onSetAll={all => setSources(all ? sources : [])} onSetEdition={toggleEdition} />
        </FilterSidebar>
    )
}
