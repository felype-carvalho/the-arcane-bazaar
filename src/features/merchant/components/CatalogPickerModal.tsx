import { useState } from 'react'
import { Plus } from 'lucide-react'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { Pagination } from '@/features/catalog/components/listing/Pagination'
import { itemName } from '@/features/catalog/model/item-translations'
import type { Item } from '@/features/catalog/types'
import { useInterfaceTranslation } from '@/app/i18n'

export function CatalogPickerModal({ items, onAdd, onClose }: { items: Item[]; onAdd: (item: Item) => void; onClose: () => void }) {
    const { t, label, language } = useInterfaceTranslation()
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(20)
    const [added, setAdded] = useState('')
    const entries = items.filter((item) => (itemName(item, language) + ' ' + item.name).toLocaleLowerCase(language).includes(search.toLocaleLowerCase(language)))
    const totalPages = Math.max(1, Math.ceil(entries.length / pageSize))
    const safePage = Math.min(page, totalPages)
    return <ModalDialog title={t('merchant.catalog')} titleId="merchant-catalog-title" eyebrow={t('merchant.inventory')} icon={<Plus size={20} />} dialogWidth="min(900px, 100%)" onClose={onClose}>
        <div className="space-y-4 p-4">
            <input autoFocus className="field w-full" aria-label={t('merchant.search')} placeholder={t('merchant.search')} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
            <p role="status" className="text-sm text-gold">{added && t('merchant.itemAdded', { name: added })}</p>
            <ul className="space-y-1">{entries.slice((safePage - 1) * pageSize, safePage * pageSize).map((item, index) => <li key={item.id + '-' + index}>
                <button className="flex w-full items-center justify-between gap-3 rounded p-3 text-left text-sm hover:bg-gold/10" onClick={() => { onAdd(item); setAdded(itemName(item, language)) }}>
                    <span>{itemName(item, language)}<span className="ml-2 text-xs text-muted">{item.source} ? {label(item.rarity)}</span></span><Plus size={16} className="shrink-0" />
                </button>
            </li>)}</ul>
            {!entries.length && <p className="py-6 text-center text-muted">{t('merchant.noItems')}</p>}
            <Pagination page={safePage} totalPages={totalPages} totalItems={entries.length} start={(safePage - 1) * pageSize + 1} end={Math.min(safePage * pageSize, entries.length)} pageSize={pageSize} onPage={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1) }} />
            <div className="flex justify-end"><button className="secondary-button" onClick={onClose}>{t('merchant.close')}</button></div>
        </div>
    </ModalDialog>
}
