import { createPortal } from 'react-dom'
import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { FilterPanel } from '@/features/catalog/components/filters/FilterPanel'
import type { Item, ItemFilters } from '@/features/catalog/types'
import { RARITIES } from '@/features/catalog/model/filtering'
import { merchantAction, merchantColors } from './merchant-actions'

export const emptyInventoryFilters = (): ItemFilters => ({ search: '', types: [], rarities: [], categories: [], sources: [], availabilities: [] })

export function InventoryFilters({ items, filters, onChange, onOpenChange }: { items: Item[]; filters: ItemFilters; onChange: (filters: ItemFilters) => void; onOpenChange?: (open: boolean) => void }) {
    const { t } = useInterfaceTranslation()
    const [open, setOpen] = useState(false)
    const active = filters.types.length + filters.rarities.length + filters.categories.length + filters.sources.length
    const available = items.filter((item) => !filters.types.length || filters.types.includes(item.type))
    const setVisible = (value: boolean) => { setOpen(value); onOpenChange?.(value) }
    return <>
        <button className={`${merchantAction} ${merchantColors.gray}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setVisible(true)}>
            <SlidersHorizontal size={16} />{t('merchant.filters')}{active > 0 && <span>({active})</span>}
        </button>
        {open && createPortal(<ModalDialog title={t('merchant.filters')} titleId="merchant-filters-title" eyebrow={t('merchant.inventory')} icon={<SlidersHorizontal size={20} />} onClose={() => setVisible(false)} dialogWidth="min(800px, 100%)" dialogHeight="min(780px, 100dvh - 32px)" bodyClassName="flex min-h-0 flex-1 flex-col">
            <FilterPanel layout="merchant" filters={filters}
                availableRarities={RARITIES.filter((rarity) => available.some((item) => item.rarity === rarity || item.availableRarities?.includes(rarity)))}
                availableCategories={[...new Set(available.flatMap((item) => item.categories))]}
                availableSources={[...new Set(available.map((item) => item.source))]}
                onSearch={(search) => onChange({ ...filters, search })}
                onTypeSelect={(type) => onChange({ ...filters, types: [type], rarities: [], categories: [], sources: [] })}
                onToggle={(group, value) => onChange({ ...filters, [group]: filters[group].includes(value as never) ? filters[group].filter((entry) => entry !== value) : [...filters[group], value] })}
                onCategorySelect={(category) => onChange({ ...filters, categories: category === 'All' ? [] : filters.categories.includes(category) ? filters.categories.filter((value) => value !== category) : [...filters.categories, category] })}
                onSourceSelect={(source) => onChange({ ...filters, sources: source === 'All' ? [] : filters.sources.includes(source) ? filters.sources.filter((value) => value !== source) : [...filters.sources, source] })}
                onClear={() => onChange(emptyInventoryFilters())} />
        </ModalDialog>, document.body)}
    </>
}
