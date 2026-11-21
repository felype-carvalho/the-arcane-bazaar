import type { Item } from '@/features/catalog/types'
import { ItemModal } from '@/features/catalog/components/item/ItemModal'
import { useState } from 'react'
import { useInterfaceTranslation } from '@/app/i18n'
import { CurrencyDisplay } from '@/features/catalog/components/pricing/CurrencyDisplay'
import type { MerchantPublicSnapshot } from '../types'

export function Inventory({ snapshot }: { snapshot: MerchantPublicSnapshot }) {
    const { t, label, language } = useInterfaceTranslation()
    const [search, setSearch] = useState('')
    const [type, setType] = useState('')
    const [rarity, setRarity] = useState('')
    const [sort, setSort] = useState('name')
    const [page, setPage] = useState(0)
    const [detail, setDetail] = useState<Item>()
    const entries = snapshot.inventory.filter((entry) => entry.name.toLocaleLowerCase(language).includes(search.toLocaleLowerCase(language)) && (!type || entry.type === type) && (!rarity || entry.rarity === rarity)).sort((a, b) => (sort === 'price' ? (a.price ?? Infinity) - (b.price ?? Infinity) : 0) || a.name.localeCompare(b.name, language))
    const safePage = Math.min(page, Math.max(0, Math.ceil(entries.length / 20) - 1))
    return <section className="space-y-4">
        <div className="flex flex-wrap gap-3">
            <input className="field min-w-40 flex-1" aria-label={t('merchant.search')} placeholder={t('merchant.search')} value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} />
            <select className="field" aria-label={t('merchant.type')} value={type} onChange={(event) => { setType(event.target.value); setPage(0) }}>
                <option value="">{t('merchant.all')}</option>
                <option value="Magic">{t('merchant.magic')}</option>
                <option value="Common">{t('merchant.common')}</option>
            </select>
            <select className="field" aria-label={t('merchant.rarity')} value={rarity} onChange={(event) => { setRarity(event.target.value); setPage(0) }}>
                <option value="">{t('merchant.all')}</option>{[...new Set(snapshot.inventory.map((entry) => entry.rarity))].map((value) => <option key={value} value={value}>{label(value)}</option>)}</select>
            <select className="field" aria-label={t('merchant.sort')} value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="name">{t('merchant.sortName')}</option>
                <option value="price">{t('merchant.sortPrice')}</option>
            </select>
        </div>
        <div className="hidden overflow-x-auto rounded border border-border md:block">
            <table className="w-full text-left text-sm">
                <thead className="bg-gold/5 text-gold"><tr>
                    <th className="p-3">{t('merchant.name')}</th><th className="p-3">{t('merchant.rarity')}</th><th className="p-3">{t('merchant.quantity')}</th><th className="p-3">{t('merchant.price')}</th>
                </tr></thead>
                <tbody>{entries.slice(safePage * 20, (safePage + 1) * 20).map((entry) => <tr key={entry.id} className="border-t border-border">
                    <td className="max-w-md p-3">{entry.item && <button className="mb-2 text-gold" onClick={() => setDetail(entry.item)}>{t('merchant.details')}</button>}<details><summary className="cursor-pointer font-display text-gold">{entry.name}</summary><p className="mt-2 whitespace-pre-wrap leading-relaxed">{entry.description}</p></details></td>
                    <td className="p-3 text-muted">{label(entry.rarity)}</td><td className="p-3">{entry.quantity}</td><td className="p-3">{entry.price === null ? t('merchant.undefined') : <CurrencyDisplay valueGp={entry.price} />}</td>
                </tr>)}</tbody>
            </table>
        </div>
        <div className="grid gap-3 md:hidden">{entries.slice(safePage * 20, (safePage + 1) * 20).map((entry) => <article key={entry.id} className="rounded border border-border bg-panel p-4">
            <div className="flex justify-between gap-3">
                <h3 className="font-display text-gold">{entry.name}</h3>
                <strong>{entry.price === null ? t('merchant.undefined') : <CurrencyDisplay valueGp={entry.price} />}</strong>
            </div>
            <p className="mt-2 text-sm text-muted">{label(entry.rarity)} ? {t('merchant.quantity')}: {entry.quantity}</p>
            <div>{entry.item && <button className="mt-2 text-sm text-gold" onClick={() => setDetail(entry.item)}>{t('merchant.details')}</button>}</div><details className="mt-3 text-sm">
                <summary className="cursor-pointer text-gold">{t('merchant.description')}</summary>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed">{entry.description}</p>
            </details>
        </article>)}</div>
        {!entries.length && <p className="py-8 text-center text-muted">{t('merchant.noItems')}</p>}
        <div className="flex items-center justify-end gap-4">
            <button className="secondary-button" disabled={!safePage} onClick={() => setPage(safePage - 1)}>{t('merchant.previous')}</button>
            <span>{safePage + 1} / {Math.max(1, Math.ceil(entries.length / 20))}</span>
            <button className="secondary-button" disabled={(safePage + 1) * 20 >= entries.length} onClick={() => setPage(safePage + 1)}>{t('merchant.next')}</button>
        </div>
        {detail && <ItemModal item={detail} onClose={() => setDetail(undefined)} />}
    </section>
}
