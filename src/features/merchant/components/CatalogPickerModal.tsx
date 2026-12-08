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
    const entries = items.filter((item) => (itemName(item, language) + ' ' + item.name).toLocaleLowerCase(language).includes(search.toLocaleLowerCase(language)))
    const totalPages = Math.max(1, Math.ceil(entries.length / pageSize))
    const safePage = Math.min(page, totalPages)
    return <ModalDialog title={t('merchant.catalog')} titleId="merchant-catalog-title" eyebrow={t('merchant.inventory')} icon={<Plus size={20} />} dialogWidth="min(900px, 100%)" onClose={onClose} dialogHeight="min(760px, 100dvh - 32px)" bodyClassName="flex min-h-0 flex-1 flex-col overflow-hidden p-4 md:p-6">
        <div className="flex min-h-0 flex-1 flex-col gap-4">
            <input autoFocus className="field w-full shrink-0" aria-label={t('merchant.search')} placeholder={t('merchant.search')} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain"><ul className="space-y-1">{entries.slice((safePage - 1) * pageSize, safePage * pageSize).map((item, index) => <li key={item.id + '-' + index}>
                <button className="flex w-full items-center justify-between gap-3 rounded p-3 text-left text-sm hover:bg-gold/10" onClick={() => onAdd(item)}>
                    <span>{itemName(item, language)}<span className="ml-2 text-xs text-muted">{item.source} ? {label(item.rarity)}</span></span><Plus size={16} className="shrink-0" />
                </button>
            </li>)}</ul>
            {!entries.length && <p className="py-6 text-center text-muted">{t('merchant.noItems')}</p>}
            </div>
            <div className="shrink-0"><Pagination page={safePage} totalPages={totalPages} totalItems={entries.length} start={(safePage - 1) * pageSize + 1} end={Math.min(safePage * pageSize, entries.length)} pageSize={pageSize} onPage={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1) }} /></div>
            <div className="flex justify-end"><button className="secondary-button" onClick={onClose}>{t('merchant.close')}</button></div>
        </div>
    </ModalDialog>
}
