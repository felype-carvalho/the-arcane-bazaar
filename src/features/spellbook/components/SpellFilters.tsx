import { useMemo } from 'react'
import { useInterfaceTranslation } from '@/app/i18n'
import { FilterDisclosure } from '@/components/ui/FilterDisclosure'
import { FilterSidebar } from '@/components/ui/FilterSidebar'
import { SourceFilterSection } from '@/features/catalog/components/filters/SourceFilterSection'
import { groups, type Group, type SpellbookState } from '../model/state'
import { SchoolBadge } from './SpellCard'
import { spellSourceSelection, type School, type Spell } from '../model/spells'
import { useSpellLabels } from '../model/presentation'

interface SpellFiltersProps {
    available: Spell[]
    book: SpellbookState
    change: (next: Partial<SpellbookState>) => void
    onClose?: () => void
}

export function SpellFilters({ available, book, change, onClose }: SpellFiltersProps) {
    const { t, language } = useInterfaceTranslation()
    const { label, measure } = useSpellLabels()
    const options = useMemo(() => new Map(groups.map(group => [
        group, [...new Set(available.flatMap(spell => spell.facets[group]))],
    ])), [available])
    const { sources, selected: selectedSources } = spellSourceSelection(available, book)
    const collator = new Intl.Collator(language, { numeric: true, sensitivity: 'base' })

    function toggle(group: Group, value: string) {
        const selected = book.filters[group] ?? []
        const next = !value ? [] : selected.includes(value) ? selected.filter(item => item !== value) : [...selected, value]
        change({ filters: { ...book.filters, [group]: next } })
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

    function optionLabel(group: Group, value: string) {
        if (group === 'level' && value === '0') return label('cantrip')
        if (group === 'components') return value
        return measure(label(value))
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
            {groups.map(group => {
                if (group === 'source') {
                    return <SourceFilterSection key={group} options={sources} selected={selectedSources}
                        noSourcesSelected={selectedSources.length === 0 ? true : undefined} onSelect={toggleSource}
                        onSetAll={all => setSources(all ? sources : [])} onSetEdition={toggleEdition} />
                }
                const availableOptions = options.get(group) ?? []
                const selected = book.filters[group] ?? []
                const values = [...new Set([...availableOptions, ...selected])].sort((left, right) => group === 'level'
                    ? Number(left) - Number(right)
                    : collator.compare(optionLabel(group, left), optionLabel(group, right)))
                return (
                    <FilterDisclosure key={group} title={label(group)} defaultOpen={group === 'level' || group === 'school'} contentClassName="mt-3 flex flex-wrap gap-2">
                        <button type="button" className="category-chip" aria-pressed={!selected.length} onClick={() => toggle(group, '')}>{t('common.all')}</button>
                        {values.map(value => (
                            <button key={value} type="button" className="category-chip" aria-pressed={selected.includes(value)} onClick={() => toggle(group, value)}>
                                {group === 'school' && availableOptions.includes(value) && <SchoolBadge school={value as School} iconOnly />}
                                {optionLabel(group, value)}
                            </button>
                        ))}
                    </FilterDisclosure>
                )
            })}
        </FilterSidebar>
    )
}
