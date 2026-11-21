import { JoinShopTooltip } from './JoinShopTooltip'
import { ALIGNMENTS, SPECIES, alignmentValue, generateIdentity } from '../model/identity'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Store, UserRound, Sparkles, Plus, Copy, Trash2, Share2 } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'
import { useSettings } from '@/features/settings'
import { getItems } from '@/features/catalog/api/catalog'
import { applySourceSelection } from '@/features/catalog/model/content-visibility'
import { itemName, loadCatalogNames } from '@/features/catalog/model/item-translations'
import { ItemModal } from '@/features/catalog/components/item/ItemModal'
import { CurrencyDisplay } from '@/features/catalog/components/pricing/CurrencyDisplay'
import { PricingModifierFields } from '@/features/catalog/components/pricing/PricingModifierFields'
import type { Item } from '@/features/catalog/types'
import type { Merchant, MerchantInventoryEntry } from '../types'
import { createMerchant, createEntry, customItem, entryPrice, generateInventory, MAGIC_RARITIES, publicSnapshot, resolveFamilies, SHOP_CATEGORIES, stockCash } from '../model/merchant'
import { readPortrait } from '../api/photo'
import { sessionState, sessionMerchant, startSession, stopSession, subscribeSession, updateSession } from '../api/session'
import { Inventory } from './Inventory'

const EMPTY_MERCHANTS: Merchant[] = []
const actionButton = 'primary-button'
const actionColors = {
    green: '[--button-border:#28734b] [--button-top:#20543b] [--button-bottom:#173f2c] [--button-shadow:8_50_25]',
    yellow: '[--button-border:#96762d] [--button-top:#69501c] [--button-bottom:#503b12] [--button-shadow:70_45_8]',
    blue: '[--button-border:#395f9a] [--button-top:#233e69] [--button-bottom:#1b2e50] [--button-shadow:8_25_60]',
    red: '',
}
const panel = 'rounded-lg border border-border bg-panel p-4 md:p-6'
export function MerchantPage() {
    const settings = useSettings()
    const { t, language, label } = useInterfaceTranslation()
    const profile = settings.profiles.find((profile) => profile.id === settings.activeProfileId)
    const saved = profile?.merchants ?? EMPTY_MERCHANTS
    const merchants = saved
    const [selected, setSelected] = useState(saved[0]?.id ?? '')
    const [search, setSearch] = useState('')
    const [items, setItems] = useState<Item[]>([])
    const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading')
    const [catalogAttempt, setCatalogAttempt] = useState(0)
    const [catalogOpen, setCatalogOpen] = useState(false)
    const [catalogSearch, setCatalogSearch] = useState('')
    const [catalogPage, setCatalogPage] = useState(0)
    const [generatorOpen, setGeneratorOpen] = useState(false)
    const [preview, setPreview] = useState<ReturnType<typeof generateInventory>>()
    const [detail, setDetail] = useState<Item>()
    const [message, setMessage] = useState('')
    const [dirty, setDirty] = useState(false)
    const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'saveError'>('saved')
    const [inventorySearch, setInventorySearch] = useState('')
    const [inventoryPage, setInventoryPage] = useState(0)
    const [inventoryType, setInventoryType] = useState('')
    const [inventoryRarity, setInventoryRarity] = useState('')
    const [inventorySort, setInventorySort] = useState('name')
    const session = useSyncExternalStore(subscribeSession, sessionState)
    const merchant = merchants.find((merchant) => merchant.id === selected) ?? merchants[0]
    const mountedRef = useRef(true)
    useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false } }, [])
    const merchantsRef = useRef(merchants)
    merchantsRef.current = merchants
    useEffect(() => {
        let active = true
        setCatalogStatus('loading')
        void Promise.all([getItems(), loadCatalogNames()]).then(([loaded]) => { if (active) { setItems(loaded); setCatalogStatus('ready') } }).catch(() => { if (active) setCatalogStatus('error') })
        return () => { active = false }
    }, [catalogAttempt])
    useEffect(() => {
        if (merchant && saveStatus === 'saved' && !dirty) {
            const timer = setTimeout(() => updateSession(merchant.id, publicSnapshot(merchant, language)), 500)
            return () => clearTimeout(timer)
        }
    }, [language])
    const editRevision = useRef(0)
    const changeList = (next: Merchant[]) => {
        const revision = ++editRevision.current
        setDirty(true); setSaveStatus('saving')
        void settings.updateMerchants(next).then(() => { if (revision === editRevision.current) { setDirty(false); setSaveStatus('saved') } }).catch(() => { if (revision === editRevision.current) setSaveStatus('saveError') })
    }
    const change = (patch: Partial<Merchant>) => { if (merchant) changeList(merchants.map((entry) => entry.id === merchant.id ? { ...entry, ...patch, updatedAt: new Date().toISOString() } : entry)) }
    const changeEntry = (id: string, patch: Partial<MerchantInventoryEntry>) => change({ inventory: merchant!.inventory.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) })
    const add = () => { const next = createMerchant(); changeList([...merchants, next]); setSelected(next.id); setPreview(undefined) }
    const available = applySourceSelection(items, settings.settings.selectedSources)
    const catalog = resolveFamilies(available).flat().filter((item) => `${itemName(item, language)} ${item.name}`.toLocaleLowerCase().includes(catalogSearch.toLocaleLowerCase()))
    const inventory = merchant?.inventory.filter((entry) => (!inventoryType || entry.item.type === inventoryType) && (!inventoryRarity || entry.item.rarity === inventoryRarity) && `${entry.item.name} ${itemName(entry.item, language)}`.toLocaleLowerCase().includes(inventorySearch.toLocaleLowerCase())).sort((a, b) => (inventorySort === 'price' ? (entryPrice(a, merchant.generation.modifiers) ?? Infinity) - (entryPrice(b, merchant.generation.modifiers) ?? Infinity) : 0) || itemName(a.item, language).localeCompare(itemName(b.item, language), language)) ?? []
    const page = Math.min(inventoryPage, Math.max(0, Math.ceil(inventory.length / 20) - 1))
    const numeric = (value: string, min: number, max = Number.MAX_SAFE_INTEGER) => value !== '' && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max
    return <main aria-label={t('merchant.title')} className="[&_label]:text-gold [&_.field-label]:text-gold [&_input]:text-cream [&_select]:text-cream [&_textarea]:text-cream min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
        <div className="mx-auto max-w-7xl">
            <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="mb-2 flex items-center gap-2 text-gold">
                        <Store size={18} />THE ARCANE BAZAAR</p>
                    <h1 className="font-display text-3xl text-cream">{t('merchant.title')}</h1>
                    <p className="mt-2 max-w-2xl text-sm text-muted">{t('merchant.intro')}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                <button className={`${actionButton} ${actionColors.green}`} onClick={add}>
                    <Plus size={16} />{t('merchant.new')}</button>
                <JoinShopTooltip buttonClassName={`${actionButton} ${actionColors.blue}`} />
                </div>
            </header>
            <div className="mb-5 flex flex-wrap items-center gap-3">
                <p role="status" className="text-sm text-muted">{t(`merchant.${saveStatus}`)}</p>{saveStatus === 'saveError' && <button className="secondary-button" onClick={() => changeList(merchants)}>{t('merchant.retry')}</button>}{message && <p role="status" className="text-sm text-gold">{message}</p>}</div>
            <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
                <aside className={panel}>
                    <input className="field w-full" aria-label={t('merchant.search')} placeholder={t('merchant.search')} value={search} onChange={(event) => setSearch(event.target.value)} />
                    <ul className="mt-4 space-y-2">{merchants.filter((entry) => `${entry.name} ${entry.location}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map((entry) => <li key={entry.id}>
                        <button className={`w-full rounded border p-3 text-left ${selected === entry.id ? 'border-gold/60 bg-gold/10 text-gold' : 'border-border text-muted'}`} aria-pressed={selected === entry.id} onClick={() => { setSelected(entry.id); setPreview(undefined); setInventoryPage(0) }}>
                            <span className="block font-display">{entry.name || t('merchant.unnamed')}</span>
                            <span className="text-xs">{entry.location} {String.fromCharCode(183)} {entry.inventory.length}</span>
                        </button>
                    </li>)}</ul>
                </aside>
                {!merchant ? <section className={`${panel} grid min-h-64 place-items-center text-muted`}>
                    <p>{t('merchant.empty')}</p>
                </section> : <div className="min-w-0 space-y-5">
                    <section className={panel}>
                        <div className="flex flex-wrap gap-5">
                            <div className="w-28 shrink-0">{merchant.photo ? <img src={merchant.photo} alt={t('merchant.photoAlt')} className="h-28 w-28 rounded-lg object-cover" /> : <div className="grid h-28 w-28 place-items-center rounded-lg border border-gold/30 bg-gold/5 text-gold">
                                <UserRound size={48} />
                            </div>}<label className="mt-2 block cursor-pointer text-xs text-gold focus-within:outline-2 focus-within:outline-gold">{t('merchant.photo')}<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) { const id = merchant.id; void readPortrait(file).then((photo) => { if (!mountedRef.current) return; changeList(merchantsRef.current.map((entry) => entry.id === id ? { ...entry, photo } : entry)) }).catch(() => setMessage(t('merchant.photoError'))) } }} />
                                </label>{merchant.photo && <button className="mt-2 text-xs text-muted" onClick={() => change({ photo: '' })}>{t('merchant.removePhoto')}</button>}</div>
                            <div className="w-full min-w-0 space-y-3 sm:w-auto sm:min-w-48 sm:flex-1">
                                <div className="grid grid-cols-2 gap-3">
                                    <label className="block min-w-0 text-sm text-gold">{t('merchant.name')}<input className="field mt-1 w-full" value={merchant.name} onChange={(event) => change({ name: event.target.value })} /></label>
                                    <label className="block min-w-0 text-sm text-gold">{t('merchant.location')}<input className="field mt-1 w-full" value={merchant.location} onChange={(event) => change({ location: event.target.value })} /></label>
                                    <label className="block min-w-0 text-sm text-gold">{t('merchant.alignment')}<select className="field mt-1 w-full" value={alignmentValue(merchant.alignment)} onChange={(event) => change({ alignment: event.target.value })}>
                                        {ALIGNMENTS.map((value) => <option key={value} value={value}>{t(`merchant.alignment.${value}`)}</option>)}
                                        {!ALIGNMENTS.some((value) => value === alignmentValue(merchant.alignment)) && <option value={merchant.alignment}>{merchant.alignment}</option>}
                                    </select></label>
                                    <label className="block min-w-0 text-sm text-gold">{t('merchant.species')}<input className="field mt-1 w-full" list="merchant-species" value={SPECIES.some((value) => value === (merchant.species ?? merchant.race)) ? t(`merchant.species.${merchant.species ?? merchant.race}` as 'merchant.species.Elf') : merchant.species ?? merchant.race ?? ''} onChange={(event) => { const value = event.target.value; const known = SPECIES.find((species) => t(`merchant.species.${species}`) === value); change({ species: known ?? value }) }} /><datalist id="merchant-species">{SPECIES.map((species) => <option key={species} value={t(`merchant.species.${species}`)} />)}</datalist></label>
                                </div>
                                <div className="flex flex-wrap gap-3">
                                    <button className={`${actionButton} ${actionColors.yellow}`} onClick={() => { const identity = generateIdentity(); const places = language === 'pt-BR' ? ['Pra\u00e7a do Mercado', 'Porto Antigo', 'Bairro das Lanternas', 'Estrada Real'] : ['Market Square', 'Old Harbor', 'Lantern Quarter', 'Kingsroad']; change({ name: identity.name, location: places[identity.locationIndex], alignment: identity.alignment, species: identity.species }) }}>
                                        <Sparkles size={14} className="mr-2 inline" />{t('merchant.identity')}</button>
                                    <button className={`${actionButton} ${actionColors.blue}`} onClick={() => { const copy = structuredClone(merchant); copy.id = crypto.randomUUID(); copy.inventory.forEach((entry) => entry.id = crypto.randomUUID()); changeList([...merchants, copy]); setSelected(copy.id) }}>
                                        <Copy size={14} className="mr-2 inline" />{t('merchant.duplicate')}</button>
                                    <button className="secondary-button" onClick={() => { if (window.confirm(t('merchant.confirmDelete'))) { if (sessionMerchant() === merchant.id) stopSession(); changeList(merchants.filter((entry) => entry.id !== merchant.id)); setSelected(merchants.find((entry) => entry.id !== merchant.id)?.id ?? '') } }}>
                                        <Trash2 size={14} className="mr-2 inline" />{t('merchant.delete')}</button>
                                </div>
                            </div>
                        </div>
                    </section>
                    <button className="secondary-button" onClick={() => { setPreview(undefined); setGeneratorOpen(true) }}><Sparkles size={16} className="mr-2 inline" />{t('merchant.generator')}</button>
                    {generatorOpen && <ModalDialog title={t('merchant.generator')} titleId="merchant-generator-title" eyebrow={t('merchant.title')} icon={<Sparkles size={20} />} dialogWidth="min(1100px, 100%)" onClose={() => { setGeneratorOpen(false); setPreview(undefined) }}>
                    <section className={panel}>
                        
                        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <label className="text-sm text-muted">{t('merchant.shop')}<select className="field mt-1 w-full" value={merchant.generation.shopType} onChange={(event) => { setPreview(undefined); change({ generation: { ...merchant.generation, shopType: event.target.value } }) }}>{Object.keys(SHOP_CATEGORIES).map((key) => <option key={key} value={key}>{t(`merchant.shop.${key}` as 'merchant.shop.general')}</option>)}</select>
                            </label>{(['level', 'players', 'mundaneCount', 'variance'] as const).map((key) => <label key={key} className="text-sm text-muted">{t(key === 'mundaneCount' ? 'merchant.mundane' : `merchant.${key}`)}<input className="field mt-1 w-full" type="number" min={key === 'mundaneCount' || key === 'variance' ? 0 : 1} max={key === 'level' ? 20 : key === 'variance' ? 100 : undefined} step={key === 'variance' ? 'any' : 1} value={merchant.generation[key]} onChange={(event) => { const number = Number(event.target.value); if (numeric(event.target.value, key === 'mundaneCount' || key === 'variance' ? 0 : 1, key === 'level' ? 20 : key === 'variance' ? 100 : Number.MAX_SAFE_INTEGER) && (key === 'variance' || Number.isSafeInteger(number))) { setPreview(undefined); change({ generation: { ...merchant.generation, [key]: number } }) } }} />
                            </label>)}</div>
                        <PricingModifierFields modifiers={merchant.generation.modifiers} setModifiers={(update) => change({ generation: { ...merchant.generation, modifiers: typeof update === 'function' ? update(merchant.generation.modifiers) : update } })} />
                        <button disabled={catalogStatus !== 'ready'} className={`${actionButton} ${actionColors.yellow}`} onClick={() => setPreview(generateInventory(available, merchant.generation))}>{t('merchant.preview')}</button>
                    </section>
                    {catalogStatus === 'error' && <p role="alert">{t('merchant.loadError')} <button className="secondary-button" onClick={() => setCatalogAttempt((value) => value + 1)}>{t('merchant.retry')}</button>
                    </p>}
                    {preview && <section className={`${panel} border-gold/50`}>
                        <h2 className="font-display text-xl text-gold">{t('merchant.previewTitle')}</h2>
                        <p className="my-3 text-sm text-muted">{t('merchant.previewHint')}</p>
                        <p className="text-sm">{preview.entries.reduce((sum, entry) => sum + entry.quantity, 0)} {t('merchant.quantity')} {String.fromCharCode(183)} {t('merchant.cash')}: <CurrencyDisplay valueGp={stockCash(preview.entries, merchant.generation.modifiers)} />
                        </p>{preview.shortages.length > 0 && <p role="status" className="my-3 text-amber-200">{t('merchant.shortages')}: {preview.shortages.map((shortage) => { const [rarity, quantity] = shortage.split(': '); return `${label(rarity)}: ${quantity}` }).join(', ')}</p>}{preview.entries.some((entry) => entryPrice(entry, merchant.generation.modifiers) === null) && <p>{t('merchant.unknownCash')}</p>}<div className="my-4 flex gap-3">
                            <button className="primary-button" onClick={() => { change({ inventory: preview.entries, cash: stockCash(preview.entries, merchant.generation.modifiers) }); setPreview(undefined); setGeneratorOpen(false) }}>{t('merchant.apply')}</button>
                            <button className={`${actionButton} ${actionColors.red}`} onClick={() => { setPreview(undefined); setGeneratorOpen(false) }}>{t('merchant.cancel')}</button>
                        </div>
                        <Inventory snapshot={publicSnapshot({ ...merchant, inventory: preview.entries }, language)} />
                    </section>}
                    {!preview && <button className={`${actionButton} ${actionColors.red}`} onClick={() => setGeneratorOpen(false)}>{t('merchant.cancel')}</button>}
                    </ModalDialog>}
                    <section className={panel}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-display text-xl text-gold">{t('merchant.cash')}</h2>
                            <span className="text-sm text-muted">{t('merchant.currency')}</span>
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-3">{[1, 0.1, 0.01].map((factor, index) => { const copper = Math.round(merchant.cash * 100); const amount = index === 0 ? Math.floor(copper / 100) : index === 1 ? Math.floor(copper % 100 / 10) : copper % 10; return <input key={factor} aria-label={`${t('merchant.cash')} ${t('merchant.currency').split(' / ')[index]}`} className="field" type="number" min={0} step={1} value={amount} onChange={(event) => { if (numeric(event.target.value, 0) && Number.isSafeInteger(Number(event.target.value))) change({ cash: Math.round((merchant.cash - amount * factor + Number(event.target.value) * factor) * 100) / 100 }) }} /> })}</div>
                        <label className="mt-4 flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={merchant.showCash} onChange={(event) => change({ showCash: event.target.checked })} />{t('merchant.showCash')}</label>
                    </section>
                    <section className={panel}>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-display text-xl text-gold">{t('merchant.inventory')}</h2>
                            <div className="flex gap-2">
                                <button disabled={catalogStatus !== 'ready'} className="secondary-button" onClick={() => setCatalogOpen(!catalogOpen)}>{t('merchant.catalog')}</button>
                                <button className="secondary-button" onClick={() => change({ inventory: [...merchant.inventory, createEntry(customItem(), true)] })}>{t('merchant.custom')}</button>
                            </div>
                        </div>
                        {catalogOpen && <div className="mb-5 rounded border border-gold/30 p-3">
                            <input className="field w-full" aria-label={t('merchant.catalog')} placeholder={t('merchant.search')} value={catalogSearch} onChange={(event) => { setCatalogSearch(event.target.value); setCatalogPage(0) }} />
                            <ul className="my-3 space-y-1">{catalog.slice(catalogPage * 20, (catalogPage + 1) * 20).map((item, index) => <li key={`${item.id}-${index}`}>
                                <button className="flex w-full justify-between rounded p-2 text-left text-sm hover:bg-gold/10" onClick={() => change({ inventory: [...merchant.inventory, createEntry(item)] })}>
                                    <span>{itemName(item, language)} <span className="text-xs text-muted">{item.source} {String.fromCharCode(183)} {label(item.rarity)}</span>
                                    </span>
                                    <Plus size={16} />
                                </button>
                            </li>)}</ul>
                            <div className="flex justify-end gap-2">
                                <button className="secondary-button" disabled={!catalogPage} onClick={() => setCatalogPage(catalogPage - 1)}>{t('merchant.previous')}</button>
                                <button className="secondary-button" disabled={(catalogPage + 1) * 20 >= catalog.length} onClick={() => setCatalogPage(catalogPage + 1)}>{t('merchant.next')}</button>
                            </div>
                        </div>}
                        <div className="mb-4 flex flex-wrap gap-3">
                            <input className="field min-w-0 flex-1" aria-label={t('merchant.inventory')} placeholder={t('merchant.search')} value={inventorySearch} onChange={(event) => { setInventorySearch(event.target.value); setInventoryPage(0) }} />
                            <select className="field" aria-label={t('merchant.type')} value={inventoryType} onChange={(event) => { setInventoryType(event.target.value); setInventoryPage(0) }}>
                                <option value="">{t('merchant.all')}</option>
                                <option value="Magic">{t('merchant.magic')}</option>
                                <option value="Common">{t('merchant.common')}</option>
                            </select>
                            <select className="field" aria-label={t('merchant.rarity')} value={inventoryRarity} onChange={(event) => { setInventoryRarity(event.target.value); setInventoryPage(0) }}><option value="">{t('merchant.all')}</option>{[...new Set(merchant.inventory.map((entry) => entry.item.rarity))].map((rarity) => <option key={rarity} value={rarity}>{label(rarity)}</option>)}</select>
                            <select className="field" aria-label={t('merchant.sort')} value={inventorySort} onChange={(event) => setInventorySort(event.target.value)}><option value="name">{t('merchant.sortName')}</option><option value="price">{t('merchant.sortPrice')}</option></select>
                        </div>
                        <div className="space-y-3">{inventory.slice(page * 20, (page + 1) * 20).map((entry) => <article key={entry.id} className="rounded border border-border bg-app/50 p-3">
                            <div className="flex items-start justify-between gap-3">{entry.custom ? <input className="field min-w-0 flex-1" aria-label={t('merchant.name')} value={entry.item.name} onChange={(event) => changeEntry(entry.id, { item: { ...entry.item, name: event.target.value } })} /> : <button className="text-left font-display text-gold" onClick={() => setDetail(entry.item)}>{itemName(entry.item, language)}</button>}<button aria-label={t('merchant.remove')} className="p-2 text-muted hover:text-red-400" onClick={() => change({ inventory: merchant.inventory.filter((item) => item.id !== entry.id) })}>
                                <Trash2 size={16} />
                            </button>
                            </div>
                            {entry.custom && <div className="my-3 grid gap-3 sm:grid-cols-2">
                                <label className="text-xs text-muted">{t('merchant.description')}<textarea className="field mt-1 w-full" value={entry.item.description} onChange={(event) => changeEntry(entry.id, { item: { ...entry.item, description: event.target.value } })} />
                                </label>
                                <div className="space-y-2">
                                    <label className="block text-xs text-muted">{t('merchant.type')}<select className="field ml-2" value={entry.item.type} onChange={(event) => changeEntry(entry.id, { item: { ...entry.item, type: event.target.value as Item['type'], rarity: event.target.value === 'Magic' ? 'Common' : 'None' } })}>
                                        <option value="Common">{t('merchant.common')}</option>
                                        <option value="Magic">{t('merchant.magic')}</option>
                                    </select>
                                    </label>{entry.item.type === 'Magic' && <label className="block text-xs text-muted">{t('merchant.rarity')}<select className="field ml-2" value={entry.item.rarity} onChange={(event) => changeEntry(entry.id, { item: { ...entry.item, rarity: event.target.value as Item['rarity'] } })}>{MAGIC_RARITIES.map((rarity) => <option key={rarity} value={rarity}>{label(rarity)}</option>)}</select>
                                    </label>}<label className="block text-xs text-muted">{t('merchant.base')}<input className="field mt-1 w-full" type="number" min={0} step="any" value={entry.item.basePriceGp ?? ''} onChange={(event) => { if (event.target.value === '' || numeric(event.target.value, 0)) changeEntry(entry.id, { item: { ...entry.item, basePriceGp: event.target.value === '' ? null : Number(event.target.value) } }) }} />
                                    </label>
                                </div>
                            </div>}
                            <div className="mt-3 grid items-end gap-3 sm:grid-cols-[100px_1fr_1fr]">
                                <label className="text-xs text-muted">{t('merchant.quantity')}<input className="field mt-1 w-full" type="number" min={0} step={1} value={entry.quantity} onChange={(event) => { if (numeric(event.target.value, 0) && Number.isSafeInteger(Number(event.target.value))) changeEntry(entry.id, { quantity: Number(event.target.value) }) }} />
                                </label>
                                <label className="text-xs text-muted">{t('merchant.price')}<input className="field mt-1 w-full" placeholder={t('merchant.automatic')} type="number" min={0} step="any" value={entry.manualPrice ?? ''} onChange={(event) => { if (event.target.value === '' || numeric(event.target.value, 0)) changeEntry(entry.id, { manualPrice: event.target.value === '' ? null : Number(event.target.value) }) }} />
                                </label>
                                <div className="text-sm">{entryPrice(entry, merchant.generation.modifiers) === null ? t('merchant.undefined') : <CurrencyDisplay valueGp={entryPrice(entry, merchant.generation.modifiers)!} />}{entry.manualPrice !== null && <button className="mt-1 block text-xs text-gold" onClick={() => changeEntry(entry.id, { manualPrice: null })}>{t('merchant.restore')}</button>}</div>
                            </div>
                        </article>)}</div>
                        {!inventory.length && <p className="py-6 text-center text-muted">{t('merchant.noItems')}</p>}<div className="mt-4 flex justify-end gap-3">
                            <button disabled={!page} className="secondary-button" onClick={() => setInventoryPage(page - 1)}>{t('merchant.previous')}</button>
                            <span>{page + 1}</span>
                            <button disabled={(page + 1) * 20 >= inventory.length} className="secondary-button" onClick={() => setInventoryPage(page + 1)}>{t('merchant.next')}</button>
                        </div>
                    </section>
                    <section className={`${panel} border-gold/30`}>
                        <h2 className="mb-3 flex items-center gap-2 font-display text-xl text-gold">
                            <Share2 size={19} />{t('merchant.share')}</h2>
                        <p className="mb-4 text-sm text-muted">{t('merchant.sessionHint')}</p>{session.code && sessionMerchant() === merchant.id ? <div className="space-y-3">
                            <p role="status">{t(session.status === 'online' ? 'merchant.online' : session.status === 'connecting' ? 'merchant.connecting' : 'merchant.offline')} {String.fromCharCode(183)} {t('merchant.count')}: {session.count}</p>
                            <strong className="block font-mono text-2xl tracking-widest text-gold">{session.code}</strong>
                            <div className="flex flex-wrap gap-3">
                                <button className="secondary-button" onClick={() => { const url = new URL(`${import.meta.env.BASE_URL}merchant/shared/${session.code}`, window.location.origin).href; void navigator.clipboard.writeText(url).then(() => setMessage(t('merchant.copied'))).catch(() => setMessage(url)) }}>{t('merchant.copy')}</button>
                                <button className="secondary-button" onClick={stopSession}>{t('merchant.stop')}</button>
                            </div>
                        </div> : <button disabled={dirty || saveStatus !== 'saved'} className="primary-button" onClick={() => { void startSession(merchant.id, publicSnapshot(merchant, language)).catch(() => setMessage(t('merchant.offline'))) }}>{t('merchant.share')}</button>}</section>
                </div>}</div>
            {detail && <ItemModal item={detail} onClose={() => setDetail(undefined)} />}
        </div>
    </main>
}
