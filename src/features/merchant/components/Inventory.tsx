import type { Item, PricingModifiers } from '@/features/catalog/types'
import { customItem, entryPricing } from '../model/merchant'
import { ItemModal } from '@/features/catalog/components/item/ItemModal'
import { Pagination } from '@/features/catalog/components/listing/Pagination'
import { useState } from 'react'
import { Eye, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'
import { Tooltip } from '@/components/ui/Tooltip'
import { CurrencyDisplay } from '@/features/catalog/components/pricing/CurrencyDisplay'
import type { MerchantInventoryEntry, MerchantPublicSnapshot } from '../types'
import { TypeMark, RarityBadge } from '@/features/catalog/components/item/ItemBadges'
import { ItemCategories } from '@/features/catalog/components/item/ItemCategories'
import { SourceChip } from '@/features/catalog/components/item/SourceChip'
import { filterAndSortItems, RARITIES } from '@/features/catalog/model/filtering'
import { merchantAction, merchantColors } from './merchant-actions'
import { emptyInventoryFilters, InventoryFilters } from './InventoryFilters'

interface InventoryProps {
    snapshot: MerchantPublicSnapshot
    showSourceChips?: boolean
    editor?: {
        modifiers: PricingModifiers
        entries: MerchantInventoryEntry[]
        onChange: (id: string, patch: Partial<MerchantInventoryEntry>) => void
        onEdit: (entry: MerchantInventoryEntry) => void
        onRemove: (id: string) => void
    }
}

export function Inventory({ snapshot, editor, showSourceChips = Boolean(editor) }: InventoryProps) {
    const { t, label, language } = useInterfaceTranslation()
    const showBothPrices = Boolean(editor || snapshot.showSellingPrices)
    const [filters, setFilters] = useState(emptyInventoryFilters)
    const [sort, setSort] = useState('name')
    const [direction, setDirection] = useState<'asc' | 'desc'>('asc')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(20)
    const [detail, setDetail] = useState<Item>()
    const items = snapshot.inventory.map((entry) => {
        const item = entry.item ?? { ...customItem(entry.name), type: entry.type as Item['type'], rarity: entry.rarity }
        return { ...item, id: entry.id, name: entry.name, tags: [...item.tags, item.name], textOverrides: { ...item.textOverrides, name: true } }
    })
    const matching = new Set(filterAndSortItems(items, filters, 'name', 'asc', language).map((item) => item.id))
    const entries = snapshot.inventory.filter((entry) => matching.has(entry.id)).sort((a, b) => {
        const value = (entry: typeof a): string | number | null => sort === 'name' ? entry.name : sort === 'type' ? label(entry.type) : sort === 'category' ? label(entry.item?.category ?? '') : sort === 'rarity' ? RARITIES.indexOf(entry.rarity) : sort === 'quantity' ? entry.quantity : sort === 'manualPrice' ? editor?.entries.find((source) => source.id === entry.id)?.manualPrice ?? entry.item?.basePriceGp ?? null : entry.price
        const left = value(a), right = value(b)
        if (left === null || right === null) return left === right ? a.name.localeCompare(b.name, language) : left === null ? 1 : -1
        const result = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), language)
        return (direction === 'asc' ? result : -result) || a.name.localeCompare(b.name, language) || a.id.localeCompare(b.id)
    })
    const header = (key: string, title: string) => <th scope="col" aria-sort={sort === key ? direction === 'asc' ? 'ascending' : 'descending' : 'none'}><button className="table-sort" onClick={() => { setSort(key); setDirection(sort === key && direction === 'asc' ? 'desc' : 'asc'); setPage(1) }}>{title}<span aria-hidden="true">{sort === key ? direction === 'asc' ? '▲' : '▼' : '⇅'}</span></button></th>
    const totalPages = Math.max(1, Math.ceil(entries.length / pageSize))
    const safePage = Math.min(page, totalPages)
    const editable = new Map(editor?.entries.map((entry) => [entry.id, entry]))
    return <section className="min-w-0 space-y-4" aria-label={t('merchant.inventory')}>
        <div className="flex flex-wrap gap-3">
            <input className="field min-w-0 flex-1" aria-label={t('merchant.search')} placeholder={t('merchant.search')} value={filters.search} onChange={(event) => { setFilters({ ...filters, search: event.target.value }); setPage(1) }} />
            <InventoryFilters items={items} filters={filters} onChange={(next) => { setFilters(next); setPage(1) }} />
        </div>
        <div className="overflow-x-auto rounded border border-border">
            <table className="w-full min-w-[640px] text-left text-sm [&_td]:px-2! [&_.table-sort]:px-2! [&_.table-heading]:px-2!" aria-label={t('merchant.inventory')}>
                <thead className="bg-panel-strong"><tr>
                    {header('name', t('merchant.name'))}
                    {header('type', t('merchant.type'))}
                    {header('category', t('filters.category'))}
                    {header('rarity', t('merchant.rarity'))}
                    {header('quantity', t('merchant.quantity'))}
                    {editor && header('manualPrice', t('merchant.basePrice'))}
                    {header('price', t(showBothPrices ? 'merchant.calculatedPrice' : 'merchant.price'))}
                    <th scope="col"><span className="table-heading">{t('merchant.actions')}</span></th>
                </tr></thead>
                <tbody>{entries.slice((safePage - 1) * pageSize, safePage * pageSize).map((entry) => {
                    const source = editable.get(entry.id)
                    const pricing = source && editor ? entryPricing(source, editor.modifiers) : null
                    const sellPrice = pricing?.sellPrice ?? (snapshot.showSellingPrices ? entry.sellPrice : null)
                    return <tr key={entry.id} className="catalog-row align-middle">
                        <td className="min-w-32 max-w-md p-3">
                            {entry.item ? <button className="text-left font-display text-[13px] font-semibold text-cream" onClick={() => setDetail(entry.item)}>{entry.name}</button> : <span className="font-semibold">{entry.name}</span>}
                            {showSourceChips && entry.item?.source && <span className="ml-2"><SourceChip source={entry.item.source} /></span>}
                        </td>
                        <td className="p-3"><TypeMark type={entry.type as Item['type']} /></td>
                        <td className="p-3 text-[12px] font-semibold"><ItemCategories categories={entry.item?.categories ?? []} /></td>
                        <td className="p-3"><RarityBadge rarity={entry.rarity} /></td>
                        <td className="p-3">{editor && source ? <input aria-label={t('merchant.quantity')} className="field w-16" type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} value={source.quantity} onChange={(event) => {
                            const value = Number(event.target.value)
                            if (event.target.value !== '' && Number.isSafeInteger(value) && value >= 0) editor.onChange(entry.id, { quantity: value })
                        }} /> : entry.quantity}</td>
                        {editor && source && <td className="p-3">
                            <div className="relative w-28">
                                <input aria-label={t('merchant.basePrice')} className={`field w-full ${source.manualPrice === null ? '' : 'pr-9!'}`} placeholder={source.item.basePriceGp?.toString() ?? t('merchant.automatic')} type="number" min={0} step="any" value={source.manualPrice ?? ''} onChange={(event) => {
                                    const value = event.target.value
                                    if (value === '' || Number.isFinite(Number(value)) && Number(value) >= 0) editor.onChange(entry.id, { manualPrice: value === '' ? null : Number(value) })
                                }} />
                                {source.manualPrice !== null && <Tooltip content={t('merchant.restore')}>
                                    <button type="button" aria-label={t('merchant.restore')} className="icon-button absolute top-1/2 right-1 size-7! -translate-y-1/2 text-gold" onClick={(event) => {
                                        event.currentTarget.parentElement?.querySelector('input')?.focus()
                                        editor.onChange(entry.id, { manualPrice: null })
                                    }}><RotateCcw size={14} aria-hidden="true" /></button>
                                </Tooltip>}
                            </div>
                        </td>}
                        <td className="p-3 font-display text-xs font-semibold text-gold-bright">{showBothPrices && entry.price !== null && sellPrice != null ? (
                            <div className="grid gap-1">
                                <span title={t('pricing.buy')}>
                                    <span className="text-green-400">{t('pricing.buyAbbreviation')}</span>{' '}
                                    <CurrencyDisplay valueGp={entry.price} />
                                </span>
                                <span title={t('pricing.sell')}>
                                    <span className="text-red-400">{t('pricing.sellAbbreviation')}</span>{' '}
                                    <CurrencyDisplay valueGp={sellPrice} />
                                </span>
                            </div>
                        ) : entry.price === null ? t('merchant.undefined') : <CurrencyDisplay valueGp={entry.price} />}</td>
                        <td className="p-3"><div className="flex gap-2">
                            {entry.item && <button aria-label={t('merchant.details')} title={t('merchant.details')} className={`${merchantAction} ${merchantColors.blue} p-2!`} onClick={() => setDetail(entry.item)}><Eye size={16} /></button>}
                            {editor && source && <>
                                <button aria-label={t('merchant.editItem')} title={t('merchant.editItem')} className={`${merchantAction} ${merchantColors.yellow} p-2!`} onClick={() => editor.onEdit(source)}><Pencil size={16} /></button>
                                <button aria-label={t('merchant.remove')} title={t('merchant.remove')} className={`${merchantAction} ${merchantColors.red} p-2!`} onClick={() => editor.onRemove(entry.id)}><Trash2 size={16} /></button>
                            </>}
                        </div></td>
                    </tr>
                })}</tbody>
            </table>
        </div>
        {!entries.length && <p className="py-8 text-center text-muted">{t('merchant.noItems')}</p>}
        <Pagination page={safePage} totalPages={totalPages} totalItems={entries.length} start={(safePage - 1) * pageSize + 1} end={Math.min(safePage * pageSize, entries.length)} pageSize={pageSize} onPage={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1) }} />
        {detail && <ItemModal item={detail} onClose={() => setDetail(undefined)} />}
    </section>
}
