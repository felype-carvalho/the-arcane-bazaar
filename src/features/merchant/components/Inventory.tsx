import type { Item } from '@/features/catalog/types'
import { ItemModal } from '@/features/catalog/components/item/ItemModal'
import { Pagination } from '@/features/catalog/components/listing/Pagination'
import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'
import { CurrencyDisplay } from '@/features/catalog/components/pricing/CurrencyDisplay'
import type { MerchantInventoryEntry, MerchantPublicSnapshot } from '../types'
import { InventoryFilters } from './InventoryFilters'

interface InventoryProps {
    snapshot: MerchantPublicSnapshot
    editor?: {
        entries: MerchantInventoryEntry[]
        onChange: (id: string, patch: Partial<MerchantInventoryEntry>) => void
        onEdit: (entry: MerchantInventoryEntry) => void
        onRemove: (id: string) => void
    }
}

export function Inventory({ snapshot, editor }: InventoryProps) {
    const { t, label, language } = useInterfaceTranslation()
    const [search, setSearch] = useState('')
    const [type, setType] = useState('')
    const [rarity, setRarity] = useState('')
    const [sort, setSort] = useState('name')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(20)
    const [detail, setDetail] = useState<Item>()
    const entries = snapshot.inventory.filter((entry) => (entry.name + ' ' + (entry.item?.name ?? '')).toLocaleLowerCase(language).includes(search.toLocaleLowerCase(language)) && (!type || entry.type === type) && (!rarity || entry.rarity === rarity)).sort((a, b) => (sort === 'price' ? (a.price ?? Infinity) - (b.price ?? Infinity) : 0) || a.name.localeCompare(b.name, language))
    const totalPages = Math.max(1, Math.ceil(entries.length / pageSize))
    const safePage = Math.min(page, totalPages)
    const editable = new Map(editor?.entries.map((entry) => [entry.id, entry]))
    return <section className="min-w-0 space-y-4" aria-label={t('merchant.inventory')}>
        <div className="flex flex-wrap gap-3">
            <input className="field min-w-0 flex-1" aria-label={t('merchant.search')} placeholder={t('merchant.search')} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
            <InventoryFilters type={type} rarity={rarity} sort={sort} rarities={[...new Set(snapshot.inventory.map((entry) => entry.rarity))]} onChange={(nextType, nextRarity, nextSort) => {
                setType(nextType); setRarity(nextRarity); setSort(nextSort); setPage(1)
            }} />
        </div>
        <div className="overflow-x-auto rounded border border-border">
            <table className="w-full min-w-[640px] text-left text-sm" aria-label={t('merchant.inventory')}>
                <thead className="bg-gold/5 text-gold"><tr>
                    <th scope="col" className="p-3">{t('merchant.name')}</th>
                    <th scope="col" className="p-3">{t('merchant.type')}</th>
                    <th scope="col" className="p-3">{t('merchant.rarity')}</th>
                    <th scope="col" className="p-3">{t('merchant.quantity')}</th>
                    {editor && <th scope="col" className="p-3">{t('merchant.price')}</th>}
                    <th scope="col" className="p-3">{t(editor ? 'merchant.calculatedPrice' : 'merchant.price')}</th>
                    {editor && <th scope="col" className="p-3">{t('merchant.actions')}</th>}
                </tr></thead>
                <tbody>{entries.slice((safePage - 1) * pageSize, safePage * pageSize).map((entry) => {
                    const source = editable.get(entry.id)
                    return <tr key={entry.id} className="border-t border-border align-top">
                        <td className="min-w-40 max-w-md p-3">
                            {entry.item ? <button className="text-left font-semibold text-gold" onClick={() => setDetail(entry.item)}>{entry.name}</button> : <span className="font-semibold">{entry.name}</span>}
                            <details className="mt-2"><summary className="cursor-pointer text-xs text-muted">{t('merchant.description')}</summary><p className="mt-2 whitespace-pre-wrap leading-relaxed">{entry.description}</p></details>
                        </td>
                        <td className="p-3 text-muted">{label(entry.type)}</td>
                        <td className="p-3 text-muted">{label(entry.rarity)}</td>
                        <td className="p-3">{editor && source ? <input aria-label={t('merchant.quantity')} className="field w-20" type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} value={source.quantity} onChange={(event) => {
                            const value = Number(event.target.value)
                            if (event.target.value !== '' && Number.isSafeInteger(value) && value >= 0) editor.onChange(entry.id, { quantity: value })
                        }} /> : entry.quantity}</td>
                        {editor && source && <td className="p-3">
                            <input aria-label={t('merchant.price')} className="field w-32" placeholder={t('merchant.automatic')} type="number" min={0} step="any" value={source.manualPrice ?? ''} onChange={(event) => {
                                const value = event.target.value
                                if (value === '' || Number.isFinite(Number(value)) && Number(value) >= 0) editor.onChange(entry.id, { manualPrice: value === '' ? null : Number(value) })
                            }} />
                            {source.manualPrice !== null && <button className="mt-1 block text-xs text-gold" onClick={() => editor.onChange(entry.id, { manualPrice: null })}>{t('merchant.restore')}</button>}
                        </td>}
                        <td className="p-3">{entry.price === null ? t('merchant.undefined') : <CurrencyDisplay valueGp={entry.price} />}</td>
                        {editor && source && <td className="p-3"><div className="flex gap-2">
                            {source.custom && <button aria-label={t('merchant.editItem')} className="p-2 text-gold" onClick={() => editor.onEdit(source)}><Pencil size={16} /></button>}
                            <button aria-label={t('merchant.remove')} className="p-2 text-muted hover:text-red-400" onClick={() => editor.onRemove(entry.id)}><Trash2 size={16} /></button>
                        </div></td>}
                    </tr>
                })}</tbody>
            </table>
        </div>
        {!entries.length && <p className="py-8 text-center text-muted">{t('merchant.noItems')}</p>}
        <Pagination page={safePage} totalPages={totalPages} totalItems={entries.length} start={(safePage - 1) * pageSize + 1} end={Math.min(safePage * pageSize, entries.length)} pageSize={pageSize} onPage={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1) }} />
        {detail && <ItemModal item={detail} onClose={() => setDetail(undefined)} />}
    </section>
}
