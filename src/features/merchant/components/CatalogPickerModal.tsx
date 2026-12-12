import { useState } from 'react'
import { Eye, Plus } from 'lucide-react'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { Pagination } from '@/features/catalog/components/listing/Pagination'
import { itemName } from '@/features/catalog/model/item-translations'
import { filterAndSortItems } from '@/features/catalog/model/filtering'
import { resolveItemSelection } from '@/features/catalog/model/items/resolve-item-selection'
import { ItemModal } from '@/features/catalog/components/item/ItemModal'
import { TypeMark, RarityBadge } from '@/features/catalog/components/item/ItemBadges'
import { ItemCategories } from '@/features/catalog/components/item/ItemCategories'
import { SourceChip } from '@/features/catalog/components/item/SourceChip'
import { CurrencyDisplay } from '@/features/catalog/components/pricing/CurrencyDisplay'
import type { Item, SortKey } from '@/features/catalog/types'
import { useInterfaceTranslation } from '@/app/i18n'
import type { MerchantInventoryEntry } from '../types'
import { ItemConfiguration } from './ItemConfiguration'
import { emptyInventoryFilters, InventoryFilters } from './InventoryFilters'
import { merchantAction, merchantColors } from './merchant-actions'

export function CatalogPickerModal({ items, onAdd, onClose }: { items: Item[]; onAdd: (item: Item, selection?: MerchantInventoryEntry['catalogSelection']) => void; onClose: () => void }) {
    const { t, language } = useInterfaceTranslation()
    const [filters, setFilters] = useState(emptyInventoryFilters)
    const [filterOpen, setFilterOpen] = useState(false)
    const [sort, setSort] = useState<SortKey>('name')
    const [direction, setDirection] = useState<'asc' | 'desc'>('asc')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(20)
    const [detail, setDetail] = useState<Item>()
    const [family, setFamily] = useState<Item>()
    const [groupId, setGroupId] = useState('')
    const [baseId, setBaseId] = useState('')
    const entries = filterAndSortItems(items, filters, sort, direction, language)
    if (sort === 'price') entries.sort((a, b) => Number(a.basePriceGp == null) - Number(b.basePriceGp == null))
    const totalPages = Math.max(1, Math.ceil(entries.length / pageSize))
    const safePage = Math.min(page, totalPages)
    const selection = family ? resolveItemSelection(family, groupId, baseId) : undefined
    const header = (key: SortKey, title: string) => <th scope="col" aria-sort={sort === key ? direction === 'asc' ? 'ascending' : 'descending' : 'none'}><button className="table-sort" onClick={() => { setSort(key); setDirection(sort === key && direction === 'asc' ? 'desc' : 'asc'); setPage(1) }}>{title}<span aria-hidden="true">{sort === key ? direction === 'asc' ? '▲' : '▼' : '⇅'}</span></button></th>
    const add = (item: Item) => {
        if (item.groupOptions || item.variantOptions) { setFamily(item); setGroupId(''); setBaseId('') }
        else onAdd(item, { familyId: item.id })
    }
    return <>
        <ModalDialog inactive={Boolean(detail || family || filterOpen)} title={t('merchant.catalog')} titleId="merchant-catalog-title" eyebrow={t('merchant.inventory')} icon={<Plus size={20} />} dialogWidth="min(1100px, 100%)" onClose={onClose} dialogHeight="min(800px, 100dvh - 32px)" bodyClassName="flex min-h-0 flex-1 flex-col overflow-hidden p-4 md:p-6">
            <div className="flex min-h-0 flex-1 flex-col gap-4">
                <div className="flex gap-3"><input autoFocus className="field min-w-0 flex-1" aria-label={t('merchant.search')} placeholder={t('merchant.search')} value={filters.search} onChange={(event) => { setFilters({ ...filters, search: event.target.value }); setPage(1) }} />
                    <InventoryFilters items={items} filters={filters} onOpenChange={setFilterOpen} onChange={(next) => { setFilters(next); setPage(1) }} />
                </div>
                <div className="arcane-scrollbar min-h-0 flex-1 overflow-auto overscroll-contain"><table className="w-full min-w-[680px] border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-panel-strong"><tr>{header('name', t('merchant.name'))}{header('type', t('merchant.type'))}{header('category', t('filters.category'))}{header('rarity', t('merchant.rarity'))}{header('price', t('merchant.base'))}<th className="p-3 text-xs text-gold">{t('merchant.actions')}</th></tr></thead>
                    <tbody>{entries.slice((safePage - 1) * pageSize, safePage * pageSize).map((item) => <tr key={item.id} className="catalog-row">
                        <td><span className="font-display text-[13px] font-semibold text-cream">{itemName(item, language)}</span><span className="ml-2"><SourceChip source={item.source} /></span></td>
                        <td><TypeMark type={item.type} /></td><td className="text-[12px] font-semibold"><ItemCategories categories={item.categories} /></td><td><RarityBadge rarity={item.rarity} /></td>
                        <td className="font-display text-xs text-gold-bright">{item.groupOptions || item.variantOptions || item.basePriceGp === null ? t('pricing.variable') : <CurrencyDisplay valueGp={item.basePriceGp} />}</td>
                        <td><div className="flex gap-2"><button className={`${merchantAction} ${merchantColors.blue} p-2!`} aria-label={t('merchant.details')} title={t('merchant.details')} onClick={() => setDetail(item)}><Eye size={16} /></button><button className={`${merchantAction} ${merchantColors.green} p-2!`} aria-label={t('merchant.addNamed', { name: itemName(item, language) })} title={t('merchant.add')} onClick={() => add(item)}><Plus size={16} /></button></div></td>
                    </tr>)}</tbody>
                </table>{!entries.length && <p className="py-6 text-center text-muted">{t('merchant.noItems')}</p>}</div>
                <div className="shrink-0"><Pagination page={safePage} totalPages={totalPages} totalItems={entries.length} start={(safePage - 1) * pageSize + 1} end={Math.min(safePage * pageSize, entries.length)} pageSize={pageSize} onPage={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1) }} /></div>
                <div className="flex justify-end"><button className="secondary-button" onClick={onClose}>{t('merchant.close')}</button></div>
            </div>
        </ModalDialog>
        {detail && <ItemModal item={detail} onClose={() => setDetail(undefined)} />}
        {family && selection && <ModalDialog title={t('variants.configuration')} titleId="merchant-configuration-title" eyebrow={itemName(family, language)} icon={<Plus size={20} />} onClose={() => setFamily(undefined)} dialogWidth="min(700px, 100%)">
            <ItemConfiguration family={family} groupId={groupId} baseId={baseId} onChange={(group, base) => { setGroupId(group); setBaseId(base) }} />
            {!selection.pendingSelection && <p className="my-4 font-display text-gold">{itemName(selection.effectiveItem, language)} {selection.effectiveItem.basePriceGp !== null && <CurrencyDisplay valueGp={selection.effectiveItem.basePriceGp} />}</p>}
            <div className="mt-4 flex justify-end gap-3"><button className="primary-button" onClick={() => setFamily(undefined)}>{t('merchant.cancel')}</button><button disabled={Boolean(selection.pendingSelection)} className={`${merchantAction} ${merchantColors.green}`} onClick={() => { onAdd(selection.effectiveItem, { familyId: family.id, groupId: selection.selectedGroupOption?.id, baseId: selection.selectedBaseOption?.id }); setFamily(undefined) }}>{t('merchant.add')}</button></div>
        </ModalDialog>}
    </>
}
