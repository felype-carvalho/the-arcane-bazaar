import { Checkbox } from '@/components/ui/Checkbox'
import { useInterfaceTranslation } from '@/app/i18n'
import { useEffect, useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FilterSidebar } from '@/components/ui/FilterSidebar'
import { FilterDisclosure } from '@/components/ui/FilterDisclosure'
import { CATEGORY_ICONS } from '../../model/items/categories'
import type { /* Availability, */ Category, ItemFilters, ItemType, Rarity } from '../../types'
import { TypeMark } from '../item/ItemBadges'
import { RarityFilterSection } from './RarityFilterSection'
import { SourceFilterSection } from './SourceFilterSection'

const TYPES: ItemType[] = ['Magic', 'Common']
// const AVAILABILITIES: Availability[] = ['Available', 'Limited', 'Unavailable']

export type FilterGroup = Exclude<keyof ItemFilters, 'search' | 'noSourcesSelected'>

interface FilterPanelControls {
    filters: ItemFilters
    availableRarities: readonly Rarity[]
    availableCategories: readonly Category[]
    availableSources: readonly string[]
    onSearch: (value: string) => void
    onTypeSelect: (value: ItemType) => void
    onToggle: (group: FilterGroup, value: string) => void
    onCategorySelect: (value: Category | 'All') => void
    onSourceSelect: (value: string) => void
    onClear: () => void
    onClose?: () => void
}

type FilterPanelProps = FilterPanelControls & (
    | { layout?: 'catalog'; onSetAllSources: (selected: boolean) => void; onSetSourceEdition?: (sources: readonly string[], selected: boolean) => void }
    | { layout: 'merchant'; onSetAllSources?: never; onSetSourceEdition?: never }
)

export function FilterPanel({ layout = 'catalog', filters, availableRarities, availableCategories, availableSources, onSearch, onTypeSelect, onToggle, onCategorySelect, onSourceSelect, onSetAllSources, onSetSourceEdition, onClear, onClose }: FilterPanelProps) {
    const { t } = useInterfaceTranslation()
    const merchantLayout = layout === 'merchant'
    const categorySection = <CategoryFilterSection key="category" options={availableCategories} selected={filters.categories} onSelect={onCategorySelect} itemType={filters.types[0] ?? 'Common'} />
    const raritySection = (!filters.types.length || filters.types[0] === 'Magic') && <RarityFilterSection key="rarity" options={availableRarities} selected={filters.rarities} onToggle={(rarity) => onToggle('rarities', rarity)} defaultOpen={merchantLayout} />
    return (
        <FilterSidebar
            regionLabel={t('filters.region')}
            searchLabel={t('filters.searchLabel')}
            placeholder={t('filters.searchPlaceholder')}
            search={filters.search}
            onSearch={onSearch}
            onClear={onClear}
            onClose={onClose}
            inset={merchantLayout}
        >
            <FilterGroupSection title={t("filters.type")} group="types" options={TYPES} selected={filters.types} onToggle={onToggle} onSingleSelect={(value) => onTypeSelect(value as ItemType)} selectionMode="single" showTypeMarks defaultOpen />
            <div className={merchantLayout ? "grid gap-x-6 md:grid-cols-2" : "contents"}>
                {merchantLayout ? [categorySection, raritySection] : [raritySection, categorySection]}
                <SourceFilterSection options={availableSources} selected={filters.sources} noSourcesSelected={filters.noSourcesSelected} onSelect={onSourceSelect} onSetAll={onSetAllSources} onSetEdition={onSetSourceEdition} />
                {/* <FilterGroupSection title="Availability" group="availabilities" options={AVAILABILITIES} selected={filters.availabilities} onToggle={onToggle} /> */}
            </div>
        </FilterSidebar>
    )
}

function FilterGroupSection({ title, group, options, selected, onToggle, onSingleSelect, selectionMode = 'multiple', colorize = false, showTypeMarks = false, defaultOpen = false }: {
    title: string
    group: FilterGroup
    options: readonly string[]
    selected: readonly string[]
    onToggle: (group: FilterGroup, value: string) => void
    onSingleSelect?: (value: string) => void
    selectionMode?: 'single' | 'multiple'
    colorize?: boolean
    showTypeMarks?: boolean
    defaultOpen?: boolean
}) {
    const { label } = useInterfaceTranslation()
    const instanceId = useId()

    return (
        <FilterDisclosure
            title={title}
            defaultOpen={defaultOpen}
            contentClassName={selectionMode === 'single' ? 'mt-3 grid grid-cols-2 overflow-hidden rounded-lg border border-gold/40 bg-panel-strong' : 'mt-3 space-y-2.5'}
        >
            {options.map((option) => (
                <label key={option} className={selectionMode === 'single'
                    ? `relative flex min-h-9 cursor-pointer items-center justify-center px-2 transition-[background-color,filter] first:border-r first:border-border motion-reduce:transition-none ${selected.includes(option) ? option === 'Magic' ? 'bg-violet-400/15 shadow-[inset_0_0_0_1px_var(--color-violet-400)]' : 'bg-slate-400/15 shadow-[inset_0_0_0_1px_var(--color-slate-400)]' : 'brightness-50 shadow-[inset_0_2px_6px_#00000080] hover:bg-white/5 hover:brightness-75 focus-within:brightness-100'}`
                    : 'group flex cursor-pointer items-center gap-2.5 text-xs text-cream transition-colors hover:text-gold-bright'}>
                    {selectionMode === 'single' ? (
                        <input type="radio" name={`filter-${group}-${instanceId}`} checked={selected.includes(option)}
                            onChange={() => onSingleSelect?.(option)} className="peer sr-only" />
                    ) : (
                        <Checkbox checked={selected.includes(option)} onChange={() => onToggle(group, option)} />
                    )}
                    {showTypeMarks
                        ? <TypeMark type={option as ItemType} />
                        : <span className={colorize ? `filter-${option.toLowerCase().replaceAll(' ', '-')}` : ''}>{label(option)}</span>}
                    {selectionMode === 'single' && <span aria-hidden="true" className="pointer-events-none absolute inset-0 peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-gold-bright" />}
                </label>
            ))}
        </FilterDisclosure>
    )
}

function CategoryFilterSection({ options, selected, onSelect, itemType }: {
    options: readonly Category[]
    selected: readonly Category[]
    onSelect: (value: Category | 'All') => void
    itemType: ItemType
}) {
    const { t, label, language } = useInterfaceTranslation()
    const [isOpen, setIsOpen] = useState(true)
    const instanceId = useId()
    const optionsId = `filter-categories-${instanceId}-options`
    const collator = new Intl.Collator(language, { sensitivity: 'base' })
    const sortedCategories = [...options].sort((left, right) => collator.compare(label(left), label(right)))

    useEffect(() => {
        if (itemType === 'Magic') setIsOpen(true)
    }, [itemType])

    return (
        <fieldset className="mt-5 border-b border-border/70 pb-4 last:border-b-0">
            <legend className="w-full">
                <button
                    type="button"
                    className="flex w-full items-center justify-between font-display text-[12px] uppercase tracking-[0.14em] text-gold"
                    aria-expanded={isOpen}
                    aria-controls={optionsId}
                    onClick={() => setIsOpen((current) => !current)}
                >
                    {t("filters.category")}<ChevronDown size={12} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
            </legend>
            <div id={optionsId} className="mt-3 flex flex-wrap gap-2" hidden={!isOpen}>
                <button type="button" className="category-chip" aria-pressed={selected.length === 0} onClick={() => onSelect('All')}>
                    {t("common.all")}</button>
                {sortedCategories.map((category) => (
                    <button key={category} type="button" className="category-chip" aria-pressed={selected.includes(category)} onClick={() => onSelect(category)}>
                        <span aria-hidden="true">{CATEGORY_ICONS[category]}</span>
                        <span>{label(category)}</span>
                    </button>
                ))}
            </div>
        </fieldset>
    )
}
