import { Tooltip } from '@/components/ui/Tooltip'
import { useInterfaceTranslation } from '@/app/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleHelp, Filter, Menu, Sparkles } from 'lucide-react'
import { getItems } from '../api/catalog'
import { applySourceSelection } from '../model/content-visibility'
import { ALL_SOURCE_CODES, normalizeSource } from '../model/sources'
import { filterAndSortItems, EMPTY_FILTERS, getAvailableFilterOptions } from '../model/filtering'
import { configurationName, loadCatalogNames } from '../model/item-translations'
import { resolveItemSelection } from '../model/items/resolve-item-selection'
import { DEFAULT_MODIFIERS } from '../model/pricing'
import type { Category, Item, ItemFilters, ItemType, PricingModifiers, SortDirection, SortKey } from '../types'
import type { CatalogPreferences } from '@/features/settings/types'
import { FilterPanel, type FilterGroup } from './filters/FilterPanel'
import { ItemDetails } from './item/ItemDetails'
import { ItemModal } from './item/ItemModal'
import { CatalogList } from './listing/CatalogList'
import { Pagination } from './listing/Pagination'

const DEFAULT_PAGE_SIZE = 20
const INITIAL_FILTERS: ItemFilters = { ...EMPTY_FILTERS, types: ['Common'] }

function updateSourceFilter(filters: ItemFilters, sources: string[] | 'all'): ItemFilters {
    const { noSourcesSelected, ...remainingFilters } = filters
    if (sources === 'all') return { ...remainingFilters, sources: [] }
    if (sources.length === 0) return { ...remainingFilters, sources, noSourcesSelected: true }
    return { ...remainingFilters, sources }
}

export interface CatalogProps {
    selectedSources?: readonly string[]
    settingsReady?: boolean
    preferences?: CatalogPreferences
    onPreferencesChange?: (preferences: CatalogPreferences) => void
}

export function Catalog({ selectedSources = ALL_SOURCE_CODES, settingsReady = true, preferences, onPreferencesChange }: CatalogProps) {
    const { t, number, language } = useInterfaceTranslation()
    const [items, setItems] = useState<Item[]>([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [loadAttempt, setLoadAttempt] = useState(0)
    const [filters, setFilters] = useState<ItemFilters>(() => preferences?.filters ?? INITIAL_FILTERS)
    const [sortKey, setSortKey] = useState<SortKey>(preferences?.sortKey ?? 'name')
    const [direction, setDirection] = useState<SortDirection>(preferences?.direction ?? 'asc')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(preferences?.pageSize ?? DEFAULT_PAGE_SIZE)
    const initialPreferencesRef = useRef(true)
    const initialPreferencesValueRef = useRef(preferences)
    const changedBeforeReadyRef = useRef(false)
    const readyAppliedRef = useRef(settingsReady)
    const skipPersistRef = useRef(false)
    const markPreferenceChange = () => { if (!settingsReady) changedBeforeReadyRef.current = true }
    const [selected, setSelected] = useState<Item | null>(null)
    const [selectedGroupOptionId, setSelectedGroupOptionId] = useState('')
    const [selectedBaseOptionId, setSelectedBaseOptionId] = useState('')
    const [modalItem, setModalItem] = useState<Item | null>(null)
    const [filtersOpen, setFiltersOpen] = useState(false)
    const [detailsOpen, setDetailsOpen] = useState(false)
    const [modifiers, setModifiers] = useState<PricingModifiers>(DEFAULT_MODIFIERS)
    const [manualPrice, setManualPrice] = useState('')

    useEffect(() => {
        let active = true
        setLoading(true)
        setLoadError(false)
        Promise.all([getItems(), loadCatalogNames()])
            .then(([catalog]) => { if (active) { setItems(catalog); setSelected(catalog[0] ?? null) } })
            .catch(() => { if (active) setLoadError(true) })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [loadAttempt])

    useEffect(() => {
        if (!settingsReady || readyAppliedRef.current) return
        readyAppliedRef.current = true
        if (changedBeforeReadyRef.current || preferences === initialPreferencesValueRef.current) return
        skipPersistRef.current = true
        setFilters(preferences?.filters ?? INITIAL_FILTERS)
        setSortKey(preferences?.sortKey ?? 'name')
        setDirection(preferences?.direction ?? 'asc')
        setPageSize(preferences?.pageSize ?? DEFAULT_PAGE_SIZE)
    }, [preferences, settingsReady])

    useEffect(() => {
        if (initialPreferencesRef.current) {
            initialPreferencesRef.current = false
            return
        }
        if (!settingsReady) {
            changedBeforeReadyRef.current = true
            return
        }
        if (skipPersistRef.current) {
            skipPersistRef.current = false
            return
        }
        if (readyAppliedRef.current) onPreferencesChange?.({ filters, sortKey, direction, pageSize })
    }, [filters, sortKey, direction, pageSize, settingsReady, onPreferencesChange])

    useEffect(() => { setPage(1) }, [filters, sortKey, direction, language])
    useEffect(() => { setManualPrice(''); setModifiers(DEFAULT_MODIFIERS); setSelectedGroupOptionId(''); setSelectedBaseOptionId('') }, [selected?.id])
    useEffect(() => { setManualPrice('') }, [selectedGroupOptionId, selectedBaseOptionId])
    useEffect(() => {
        const shouldLock = Boolean(modalItem) || filtersOpen || detailsOpen
        document.body.style.overflow = shouldLock ? 'hidden' : ''
        return () => { document.body.style.overflow = '' }
    }, [modalItem, filtersOpen, detailsOpen])

    const visibleItems = useMemo(() => applySourceSelection(items, selectedSources), [items, selectedSources])
    const selectedType = filters.types[0] ?? 'Common'
    const availableFilterOptions = useMemo(() => getAvailableFilterOptions(visibleItems, selectedType), [selectedType, visibleItems])
    const filtered = useMemo(() => filterAndSortItems(visibleItems, filters, sortKey, direction, language), [visibleItems, filters, sortKey, direction, language])
    const totalPages = Math.ceil(filtered.length / pageSize)
    const safePage = Math.min(page, Math.max(totalPages, 1))
    const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)
    const selection = selected ? resolveItemSelection(selected, selectedGroupOptionId, selectedBaseOptionId) : undefined
    const selectedVariantOption = selection?.selectedBaseOption
    const selectGroupOption = (optionId: string) => {
        const nextItem = selected?.groupOptions?.find((option) => option.id === optionId)?.resolvedItem
        const nextBaseOption = selectedVariantOption && nextItem?.variantOptions?.find((option) => option.baseItemId === selectedVariantOption.baseItemId)
        setSelectedGroupOptionId(optionId)
        setSelectedBaseOptionId(nextBaseOption?.id ?? '')
        setManualPrice('')
    }

    useEffect(() => {
        setSelected((current) => {
            const matchingItem = current && filtered.find((item) => item.id === current.id)
            return matchingItem ?? filtered[0] ?? null
        })
    }, [filtered])

    useEffect(() => {
        if (selectedGroupOptionId && !selection?.selectedGroupOption) {
            setSelectedGroupOptionId('')
            setSelectedBaseOptionId('')
        } else if (selectedBaseOptionId && !selection?.selectedBaseOption) {
            setSelectedBaseOptionId('')
        } else if (selection?.selectedBaseOption && selectedBaseOptionId !== selection.selectedBaseOption.id) {
            setSelectedBaseOptionId(selection.selectedBaseOption.id)
        }
        setModalItem(null)
    }, [selected, selectedGroupOptionId, selectedBaseOptionId, selection?.selectedGroupOption, selection?.selectedBaseOption])

    useEffect(() => {
        if (loading || loadError || !settingsReady) return
        const availableRarities = new Set(availableFilterOptions.rarities)
        const availableCategories = new Set(availableFilterOptions.categories)
        const availableSources = new Set(availableFilterOptions.sources)

        setFilters((current) => {
            const rarities = current.rarities.filter((rarity) => availableRarities.has(rarity))
            const categories = current.categories.filter((category) => availableCategories.has(category))
            const sources = current.sources.filter((source) => availableSources.has(normalizeSource(source)))
            if (rarities.length === current.rarities.length && categories.length === current.categories.length && sources.length === current.sources.length) return current
            return { ...current, rarities, categories, sources }
        })
    }, [availableFilterOptions, loading, loadError, settingsReady])

    const toggleFilter = (group: FilterGroup, value: string) => {
        markPreferenceChange()
        setFilters((current) => {
            const values = current[group] as string[]
            return { ...current, [group]: values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value] }
        })
    }

    const selectType = (type: ItemType) => {
        markPreferenceChange()
        const available = getAvailableFilterOptions(visibleItems, type)
        const rarities = new Set(available.rarities)
        const categories = new Set(available.categories)
        const sources = new Set(available.sources)

        setFilters((current) => ({
            ...current,
            types: [type],
            rarities: current.rarities.filter((rarity) => rarities.has(rarity)),
            categories: current.categories.filter((category) => categories.has(category)),
            sources: current.sources.filter((source) => sources.has(normalizeSource(source))),
        }))
    }

    const selectCategory = (category: Category | 'All') => {
        markPreferenceChange()
        setFilters((current) => {
            if (category === 'All') return current.categories.length ? { ...current, categories: [] } : current

            const categories = current.categories.includes(category)
                ? current.categories.filter((entry) => entry !== category)
                : [...current.categories, category]
            return { ...current, categories }
        })
    }

    const selectItem = (item: Item) => {
        setSelected(item)
        if (window.innerWidth < 1280) setDetailsOpen(true)
    }

    const updateSources = (sources: readonly string[], selected?: boolean) => {
        markPreferenceChange()
        setFilters((current) => {
            const availableSources = availableFilterOptions.sources
            const savedSources = new Set(current.sources.map(normalizeSource))
            const explicitSelection = current.noSourcesSelected || savedSources.size > 0
            const selection = new Set(explicitSelection ? availableSources.filter(code => savedSources.has(code)) : availableSources)
            for (const source of sources) {
                const code = normalizeSource(source)
                if (selected ?? !selection.has(code)) selection.add(code)
                else selection.delete(code)
            }
            const nextSources = availableSources.filter(code => selection.has(code))
            return updateSourceFilter(current, nextSources.length === availableSources.length ? 'all' : nextSources)
        })
    }

    const selectSource = (source: string) => updateSources([source])

    const setAllSources = (selected: boolean) => {
        markPreferenceChange()
        setFilters((current) => updateSourceFilter(current, selected ? 'all' : []))
    }

    const sort = (key: SortKey) => {
        markPreferenceChange()
        if (key === sortKey) setDirection((current) => current === 'asc' ? 'desc' : 'asc')
        else { setSortKey(key); setDirection('asc') }
    }

    const changePageSize = (nextPageSize: number) => {
        markPreferenceChange()
        setPageSize(nextPageSize)
        setPage(1)
    }

    return (
        <>
            <div className="flex min-h-0 flex-1">
                <div className="hidden w-[270px] shrink-0 border-r border-border lg:block">
                    <FilterPanel filters={filters} availableRarities={availableFilterOptions.rarities} availableCategories={availableFilterOptions.categories} availableSources={availableFilterOptions.sources} onSearch={(search) => { markPreferenceChange(); setFilters((current) => ({ ...current, search })) }} onTypeSelect={selectType} onToggle={toggleFilter} onCategorySelect={selectCategory} onSourceSelect={selectSource} onSetAllSources={setAllSources} onSetSourceEdition={updateSources} onClear={() => { markPreferenceChange(); setFilters(INITIAL_FILTERS) }} />
                </div>

                <main className="flex min-w-0 flex-1 flex-col bg-catalog">
                    <div className="flex min-h-12 items-center justify-between border-b border-border bg-panel px-3 lg:hidden">
                        <button className="secondary-button" onClick={() => setFiltersOpen(true)}><Filter size={14} /> {t("catalog.filters")}</button>
                        <span className="text-[10px] text-muted">{number(filtered.length)} {t("catalog.itemCountLabel")}</span>
                        <button className="secondary-button" onClick={() => selected && setDetailsOpen(true)} disabled={!selected}><Menu size={14} /> {t("catalog.item")}</button>
                    </div>

                    <div className="min-h-0 flex-1">
                        {loading || !settingsReady ? (
                            <div className="flex h-full items-center justify-center"><div className="text-center"><Sparkles className="mx-auto animate-pulse text-gold" /><p className="mt-3 font-display text-xs text-muted">{t("catalog.loading")}</p></div></div>
                        ) : loadError ? (
                            <div className="flex h-full items-center justify-center p-6 text-center"><div><h2 className="font-display text-lg text-cream">{t("catalog.loadError")}</h2><button type="button" className="secondary-button mt-4" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>{t('common.retry')}</button></div></div>
                        ) : (
                            <CatalogList items={pageItems} selectedId={selected?.id} sortKey={sortKey} direction={direction} onSort={sort} onSelect={selectItem} />
                        )}
                    </div>

                    <Pagination page={safePage} totalPages={totalPages} totalItems={filtered.length} start={filtered.length ? (safePage - 1) * pageSize + 1 : 0} end={Math.min(safePage * pageSize, filtered.length)} pageSize={pageSize} onPage={setPage} onPageSizeChange={changePageSize} />
                </main>

                <div className="hidden w-[360px] shrink-0 border-l border-border xl:block">
                    {selected ? <ItemDetails item={selected} selectedGroupOption={selection?.selectedGroupOption} onGroupOptionSelect={selectGroupOption} selectedVariantOption={selectedVariantOption} onVariantOptionSelect={setSelectedBaseOptionId} onOpenModal={setModalItem} modifiers={modifiers} setModifiers={setModifiers} manualPrice={manualPrice} setManualPrice={setManualPrice} /> : <div className="grid h-full place-items-center text-sm text-muted">{t("catalog.selectItem")}</div>}
                </div>
            </div>

            {filtersOpen && (
                <div className="drawer-backdrop lg:hidden" onMouseDown={(event) => { if (event.currentTarget === event.target) setFiltersOpen(false) }}>
                    <div className="drawer left"><FilterPanel filters={filters} availableRarities={availableFilterOptions.rarities} availableCategories={availableFilterOptions.categories} availableSources={availableFilterOptions.sources} onSearch={(search) => { markPreferenceChange(); setFilters((current) => ({ ...current, search })) }} onTypeSelect={selectType} onToggle={toggleFilter} onCategorySelect={selectCategory} onSourceSelect={selectSource} onSetAllSources={setAllSources} onSetSourceEdition={updateSources} onClear={() => { markPreferenceChange(); setFilters(INITIAL_FILTERS) }} onClose={() => setFiltersOpen(false)} /></div>
                </div>
            )}

            {detailsOpen && selected && (
                <div className="drawer-backdrop xl:hidden" onMouseDown={(event) => { if (event.currentTarget === event.target) setDetailsOpen(false) }}>
                    <div className="drawer right"><ItemDetails item={selected} selectedGroupOption={selection?.selectedGroupOption} onGroupOptionSelect={selectGroupOption} selectedVariantOption={selectedVariantOption} onVariantOptionSelect={setSelectedBaseOptionId} onClose={() => setDetailsOpen(false)} onOpenModal={setModalItem} modifiers={modifiers} setModifiers={setModifiers} manualPrice={manualPrice} setManualPrice={setManualPrice} /></div>
                </div>
            )}

            {modalItem && <ItemModal configurationSummary={configurationName(selection?.selectedGroupOption, selection?.selectedBaseOption, language)} item={modalItem} selectedVariantOption={selectedVariantOption} onClose={() => setModalItem(null)} />}
            <Tooltip content={t("catalog.pricingDisclaimer")}><button className="help-button" aria-label={t("catalog.prototypeHelp")}><CircleHelp size={18} /></button></Tooltip>
        </>
    )
}
