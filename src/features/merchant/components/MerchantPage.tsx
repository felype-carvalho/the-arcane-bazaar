import { Checkbox } from '@/components/ui/Checkbox'
import { AdjustmentBreakdown } from '@/features/catalog/components/pricing/AdjustmentBreakdown'
import { PricingHelp } from '@/features/catalog/components/pricing/PricingHelp'
import { pricingAdjustments } from '@/features/catalog/model/pricing'
import { JoinShopTooltip } from './JoinShopTooltip'
import { ALIGNMENTS, SPECIES, alignmentValue } from '../model/identity'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { AlertDialog } from '@/components/ui/AlertDialog'
import { Notification } from '@/components/ui/Notification'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Trans } from 'react-i18next'
import { BookUser, Box, Check, HandCoins, MapPin, Store, Sparkles, Plus, Copy, Trash2, Share2, Pencil, Search, Settings } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'
import { useSettings } from '@/features/settings'
import { getItems } from '@/features/catalog/api/catalog'
import { applySourceSelection } from '@/features/catalog/model/content-visibility'
import { loadCatalogNames } from '@/features/catalog/model/item-translations'
import { ItemModal } from '@/features/catalog/components/item/ItemModal'
import { CurrencyDisplay } from '@/features/catalog/components/pricing/CurrencyDisplay'
import { PricingModifierFields } from '@/features/catalog/components/pricing/PricingModifierFields'
import type { Item } from '@/features/catalog/types'
import nightMarketBackground from '../assets/night-market-medieval.png'
import type { Merchant, MerchantInventoryEntry } from '../types'
import { createMerchant, createEntry, customItem, DEFAULT_GENERATED_ITEM_MAX, entryPrice, generateInventory, publicSnapshot, SHOP_CATEGORIES, stockCash } from '../model/merchant'
import { MerchantEditModal } from './MerchantEditModal'
import { PortraitModal } from './PortraitModal'
import { MerchantPortrait } from './MerchantPortrait'
import { itemName } from '@/features/catalog/model/item-translations'
import { sessionState, sessionMerchant, startSession, stopSession, subscribeSession, updateSession } from '../api/session'
import { Inventory } from './Inventory'
import { CatalogPickerModal } from './CatalogPickerModal'
import { CustomItemModal } from './CustomItemModal'

import { COIN_UNITS, coinsFromGp, coinsToGp } from '@/features/catalog/model/currency'

const EMPTY_MERCHANTS: Merchant[] = []
const actionButton = 'primary-button'
const actionColors = {
    green: '[--button-border:#28734b] [--button-top:#20543b] [--button-bottom:#173f2c] [--button-shadow:8_50_25]',
    yellow: '[--button-border:#96762d] [--button-top:#69501c] [--button-bottom:#503b12] [--button-shadow:70_45_8]',
    blue: '[--button-border:#395f9a] [--button-top:#233e69] [--button-bottom:#1b2e50] [--button-shadow:8_25_60]',
    purple: '[--button-border:#754d9d] [--button-top:#4e2c70] [--button-bottom:#3c2058] [--button-shadow:40_12_65]',
    orange: '[--button-border:#ef923a] [--button-top:#b65311] [--button-bottom:#883608] [--button-shadow:95_40_6]',
    red: '',
}
const panel = 'rounded-lg border border-gold/30 bg-panel p-4 md:p-6'
const generationQuantityFields = [
    { key: 'variance', min: 0, max: 100, step: 'any' },
    { key: 'magicItemMax', min: 1, max: Number.MAX_SAFE_INTEGER, step: 1 },
    { key: 'mundaneItemMax', min: 1, max: Number.MAX_SAFE_INTEGER, step: 1 },
] as const
type GenerationQuantityField = typeof generationQuantityFields[number]

type MerchantNotification = { type: 'itemAdded'; item: Item } | { type: 'linkCopied' }
type MerchantAction = { type: 'deleteMerchant' | 'replaceStock' } | { type: 'removeItem' | 'removeModifier'; id: string }

export function MerchantPage() {
    const settings = useSettings()
    const { t, language, label, number } = useInterfaceTranslation()
    const profile = settings.profiles.find((profile) => profile.id === settings.activeProfileId)
    const saved = profile?.merchants ?? EMPTY_MERCHANTS
    const merchants = saved
    const [selected, setSelected] = useState(saved[0]?.id ?? '')
    const [search, setSearch] = useState('')
    const [items, setItems] = useState<Item[]>([])
    const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading')
    const [catalogAttempt, setCatalogAttempt] = useState(0)
    const [catalogOpen, setCatalogOpen] = useState(false)
    const [editOpen, setEditOpen] = useState(false)
    const [portraitOpen, setPortraitOpen] = useState(false)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [notification, setNotification] = useState<MerchantNotification & { revision: number }>()
    const [customDraft, setCustomDraft] = useState<{ entry: MerchantInventoryEntry; editing: boolean }>()
    const [generatorOpen, setGeneratorOpen] = useState(false)
    const [generationInputs, setGenerationInputs] = useState<Partial<Record<GenerationQuantityField['key'], string>>>({})
    const [preview, setPreview] = useState<ReturnType<typeof generateInventory>>()
    const [confirmation, setConfirmation] = useState<{
        action: MerchantAction
        merchantId: string
        profileId: string
    }>()
    const [detail, setDetail] = useState<Item>()
    const [message, setMessage] = useState('')
    const [dirty, setDirty] = useState(false)
    const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'saveError'>('saved')
    const session = useSyncExternalStore(subscribeSession, sessionState)
    const merchant = merchants.find((merchant) => merchant.id === selected) ?? merchants[0]
    const merchantListRef = useRef<HTMLDivElement>(null)
    const newMerchantId = useRef<string>(undefined)
    const searchQuery = search.toLocaleLowerCase()
    const locationGroups = new Map<string, { location: string; entries: Merchant[] }>()
    for (const entry of merchants) {
        if (!`${entry.name} ${entry.location}`.toLocaleLowerCase().includes(searchQuery)) continue
        const location = entry.location.trim()
        const locationKey = location.toLocaleLowerCase()
        const group = locationGroups.get(locationKey)
        if (group) group.entries.push(entry)
        else locationGroups.set(locationKey, { location, entries: [entry] })
    }
    const unassigned = locationGroups.get('')
    if (unassigned) {
        locationGroups.delete('')
        locationGroups.set('', unassigned)
    }
    const commonAdjustments = merchant && pricingAdjustments('Common', merchant.modifiers)
    const magicAdjustments = merchant && pricingAdjustments('Magic', merchant.modifiers)
    const previewCash = preview && merchant ? stockCash(preview.entries, merchant.modifiers) : 0
    const pendingAction = confirmation && confirmation.merchantId === merchant?.id && confirmation.profileId === settings.activeProfileId
        ? confirmation.action
        : undefined
    useEffect(() => {
        setEditOpen(false)
        setPortraitOpen(false)
        setSettingsOpen(false)
        setNotification(undefined)
        setCatalogOpen(false)
        setCustomDraft(undefined)
        setGeneratorOpen(false)
        setGenerationInputs({})
        setPreview(undefined)
        setConfirmation(undefined)
    }, [merchant?.id, settings.activeProfileId])
    useEffect(() => {
        if (!notification) return
        const timer = setTimeout(() => setNotification(undefined), 3000)
        return () => clearTimeout(timer)
    }, [notification])
    useEffect(() => {
        const list = merchantListRef.current
        if (!list || !merchant || merchant.id !== newMerchantId.current) return
        newMerchantId.current = undefined
        list.scrollTop = list.scrollHeight
    }, [merchant])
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
    const requestConfirmation = (action: MerchantAction) => {
        if (merchant) setConfirmation({ action, merchantId: merchant.id, profileId: settings.activeProfileId })
    }
    const itemToRemove = pendingAction?.type === 'removeItem' ? merchant?.inventory.find((entry) => entry.id === pendingAction.id) : undefined
    const modifierToRemove = pendingAction?.type === 'removeModifier' ? merchant?.modifiers.custom.find((entry) => entry.id === pendingAction.id) : undefined
    let confirmationMessage: string | undefined
    if (merchant && pendingAction) {
        switch (pendingAction.type) {
            case 'deleteMerchant': {
                const name = merchant.name || t('merchant.unnamed')
                confirmationMessage = t(sessionMerchant() === merchant.id ? 'merchant.confirm.deleteHostedMerchant' : 'merchant.confirm.deleteMerchant', { name })
                break
            }
            case 'replaceStock':
                if (preview) confirmationMessage = t('merchant.confirm.replaceStock')
                break
            case 'removeItem':
                if (itemToRemove) confirmationMessage = t('merchant.confirm.removeItem', { name: itemName(itemToRemove.item, language) })
                break
            case 'removeModifier':
                if (modifierToRemove) confirmationMessage = t('merchant.confirm.removeModifier', { name: modifierToRemove.name })
                break
        }
    }
    useEffect(() => {
        if (confirmation && !confirmationMessage) setConfirmation(undefined)
    }, [confirmation, confirmationMessage])
    const confirmAction = () => {
        setConfirmation(undefined)
        if (!merchant || !pendingAction || !confirmationMessage) return
        switch (pendingAction.type) {
            case 'deleteMerchant': {
                if (sessionMerchant() === merchant.id) stopSession()
                const remaining = merchants.filter((entry) => entry.id !== merchant.id)
                changeList(remaining)
                setSelected(remaining[0]?.id ?? '')
                break
            }
            case 'replaceStock':
                if (preview) {
                    change({ inventory: preview.entries, cash: previewCash, coins: coinsFromGp(previewCash) })
                    setPreview(undefined)
                    setGeneratorOpen(false)
                }
                break
            case 'removeItem':
                change({ inventory: merchant.inventory.filter((entry) => entry.id !== pendingAction.id) })
                break
            case 'removeModifier':
                change({ modifiers: { ...merchant.modifiers, custom: merchant.modifiers.custom.filter((entry) => entry.id !== pendingAction.id) } })
                break
        }
    }
    const add = () => {
        const next = createMerchant()
        newMerchantId.current = next.id
        setSearch('')
        changeList([...merchants, next])
        setSelected(next.id)
        setPreview(undefined)
    }
    const available = applySourceSelection(items, settings.settings.selectedSources)
    const numeric = (value: string, min: number, max = Number.MAX_SAFE_INTEGER) => value !== '' && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max
    const validGenerationInput = (value: string, field: GenerationQuantityField) => numeric(value, field.min, field.max)
        && (field.step === 'any' || Number.isSafeInteger(Number(value)))
    const hasInvalidGenerationInput = generationQuantityFields.some((field) => {
        const value = generationInputs[field.key]
        return value !== undefined && !validGenerationInput(value, field)
    })
    const showNotification = (next: MerchantNotification) => {
        setNotification((current) => ({ ...next, revision: (current?.revision ?? 0) + 1 }))
    }
    const copyShopLink = async () => {
        const url = new URL(`${import.meta.env.BASE_URL}merchant/shared/${session.code}`, window.location.origin).href
        try {
            await navigator.clipboard.writeText(url)
            showNotification({ type: 'linkCopied' })
        } catch {
            setMessage(url)
        }
    }

    return <main
        aria-label={t('merchant.title')}
        className="[&_label]:text-gold [&_.field-label]:text-gold [&_input]:text-cream [&_select]:text-cream [&_textarea]:text-cream min-h-0 flex-1 overflow-y-auto bg-app bg-cover bg-center bg-no-repeat p-4 md:p-8"
        style={{ backgroundImage: `linear-gradient(180deg, rgb(9 11 21 / 78%), rgb(9 11 21 / 36%)), url("${nightMarketBackground}")` }}
    >
        <div className="mx-auto max-w-7xl">
            <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="mb-2 flex items-center gap-2 text-gold">
                        <Store size={18} />THE ARCANE BAZAAR</p>
                    <h1 className="font-display text-3xl text-cream">{t('merchant.title')}</h1>
                    <p className="mt-2 max-w-2xl text-sm text-silver">{t('merchant.intro')}</p>
                </div>
                <JoinShopTooltip buttonClassName={`${actionButton} ${actionColors.blue}`} />
            </header>
            <div className="mb-5 flex flex-wrap items-center gap-3">
                <p role="status" className="text-sm text-silver">{t(`merchant.${saveStatus}`)}</p>{saveStatus === 'saveError' && <button className="secondary-button" onClick={() => changeList(merchants)}>{t('merchant.retry')}</button>}{message && <p role="status" className="text-sm text-gold">{message}</p>}</div>
            <div className="grid items-start gap-5 lg:grid-cols-[232px_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
                <aside aria-labelledby="merchant-selector-title" className={`min-w-0 rounded-lg border border-gold/50 bg-panel p-4 ${merchant ? 'lg:row-span-3 xl:row-span-2' : ''}`}>
                    <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-1">
                        <h2 id="merchant-selector-title" className="col-start-2 wrap-anywhere text-center font-display text-xl leading-tight text-cream">{t('merchant.selectorTitle')}</h2>
                        <button type="button" className="grid size-9 shrink-0 place-items-center rounded border border-gold/50 text-gold hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-gold" aria-label={t('merchant.new')} title={t('merchant.new')} onClick={add}>
                            <Plus size={19} aria-hidden="true" />
                        </button>
                    </div>
                    <div className="mx-auto my-3 flex w-3/4 items-center gap-1.5" aria-hidden="true">
                        <span className="h-px flex-1 bg-linear-to-r from-transparent to-gold/70" />
                        <span className="size-1.5 rotate-45 border border-gold" />
                        <span className="h-px flex-1 bg-linear-to-l from-transparent to-gold/70" />
                    </div>
                    <div className="relative">
                        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gold" aria-hidden="true" />
                        <input className="field search-field w-full" type="search" aria-label={t('merchant.selectorSearch')} placeholder={t('merchant.selectorSearch')} value={search} onChange={(event) => setSearch(event.target.value)} />
                    </div>
                    {merchant && (locationGroups.size > 0 ? <div ref={merchantListRef} className="mt-4 max-h-96 space-y-4 overflow-y-auto p-1">
                        {[...locationGroups].map(([locationKey, { location, entries }]) => <section key={locationKey}>
                            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-cream">
                                <MapPin size={17} className="shrink-0" aria-hidden="true" />
                                <span className="min-w-0 wrap-anywhere">{location || t('merchant.selectorNoLocation')}</span>
                                <span className="h-px min-w-3 flex-1 bg-gold/50" aria-hidden="true" />
                            </h3>
                            <ul className="space-y-1.5">
                                {entries.map((entry) => {
                                    const isSelected = merchant.id === entry.id
                                    return <li key={entry.id}>
                                        <button type="button" className={`flex w-full items-center gap-2 rounded-lg border px-2 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-gold ${isSelected ? 'border-gold/80 bg-gold/10 hover:bg-gold/15' : 'border-border bg-surface/60 hover:border-gold/50'}`} aria-pressed={isSelected} onClick={() => { setSelected(entry.id); setPreview(undefined) }}>
                                            <MerchantPortrait photo={entry.photo} alt="" className="size-10 shrink-0 rounded-full ring-1 ring-gold/50" />
                                            <span className="min-w-0 flex-1">
                                                <span className="block wrap-anywhere font-display text-sm font-bold text-cream">{entry.name || t('merchant.unnamed')}</span>
                                                <span className="mt-1 flex items-center gap-1.5 text-xs text-silver">
                                                    <Box size={13} className="shrink-0 text-gold" aria-hidden="true" />
                                                    {t('merchant.itemCount', { count: entry.inventory.length })}
                                                </span>
                                            </span>
                                            {isSelected && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-gold text-panel" aria-hidden="true"><Check size={13} strokeWidth={3} /></span>}
                                        </button>
                                    </li>
                                })}
                            </ul>
                        </section>)}
                    </div> : <p role="status" className="mt-4 text-sm text-muted">{t('merchant.selectorNoResults')}</p>)}
                </aside>
                {!merchant ? <section className={`${panel} grid min-h-64 place-items-center text-muted xl:col-span-2`}>
                    <p>{t('merchant.empty')}</p>
                </section> : <div className="contents">
                    <section className={`${panel} min-w-0 xl:row-span-2 xl:self-stretch`}>
                        <div className="mb-4 flex items-center justify-between gap-2">
                            <h2 className="flex items-center gap-2 font-display text-xl text-cream">
                                <BookUser size={19} className="shrink-0" aria-hidden="true" />{t('merchant.information')}
                            </h2>
                            <button className="icon-button shrink-0" aria-haspopup="dialog" aria-label={t('merchant.settings')} title={t('merchant.settings')} onClick={() => setSettingsOpen(true)}><Settings size={18} /></button>
                        </div>
                        <div className="flex items-start gap-3 sm:gap-5">
                            <button type="button" className="group relative size-20 shrink-0 sm:size-28 cursor-pointer overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold" aria-label={t('merchant.photo')} title={t('merchant.photo')} aria-haspopup="dialog" onClick={() => setPortraitOpen(true)}>
                                <MerchantPortrait photo={merchant.photo} alt={t('merchant.photoAlt')} className="h-full w-full rounded-lg" />
                                <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><Pencil size={24} /></span>
                            </button>
                            <dl className="grid min-w-0 flex-1 grid-cols-2 gap-3 break-words text-sm">
                                <div><dt className="text-gold">{t('merchant.name')}</dt><dd className="mt-1 text-cream">{merchant.name || t('merchant.unnamed')}</dd></div>
                                <div><dt className="text-gold">{t('merchant.location')}</dt><dd className="mt-1 text-cream">{merchant.location || '—'}</dd></div>
                                <div><dt className="text-gold">{t('merchant.alignment')}</dt><dd className="mt-1 text-cream">{ALIGNMENTS.some((value) => value === alignmentValue(merchant.alignment)) ? t(`merchant.alignment.${alignmentValue(merchant.alignment)}` as 'merchant.alignment.neutral') : merchant.alignment}</dd></div>
                                <div><dt className="text-gold">{t('merchant.species')}</dt><dd className="mt-1 text-cream">{SPECIES.some((value) => value === (merchant.species ?? merchant.race)) ? t(`merchant.species.${merchant.species ?? merchant.race}` as 'merchant.species.Elf') : (merchant.species ?? merchant.race) || '—'}</dd></div>
                            </dl>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <button className={`${actionButton} ${actionColors.purple}`} onClick={() => { setPreview(undefined); setGenerationInputs({}); setGeneratorOpen(true) }}><Sparkles size={16} className="mr-2 inline" />{t('merchant.generateStock')}</button>
                            <button className={`${actionButton} ${actionColors.blue}`} onClick={() => { const copy = structuredClone(merchant); copy.id = crypto.randomUUID(); copy.inventory.forEach((entry) => entry.id = crypto.randomUUID()); changeList([...merchants, copy]); setSelected(copy.id) }}>
                                <Copy size={14} className="mr-2 inline" />{t('merchant.duplicate')}</button>
                            <button type="button" className={`${actionButton} ${actionColors.yellow}`} aria-label={t('merchant.edit')} title={t('merchant.edit')} aria-haspopup="dialog" onClick={() => setEditOpen(true)}>
                                <Pencil size={16} aria-hidden="true" />
                            </button>
                            <button type="button" className={`${actionButton} ${actionColors.red}`} aria-label={t('merchant.delete')} title={t('merchant.delete')} onClick={() => requestConfirmation({ type: 'deleteMerchant' })}>
                                <Trash2 size={16} aria-hidden="true" />
                            </button>
                        </div>
                        <section className="mt-4" aria-labelledby="merchant-market-modifiers">
                            <div className="mb-2 flex items-center gap-1 text-cream [&_button]:text-cream">
                                <h3 id="merchant-market-modifiers" className="font-display text-sm">{t('merchant.marketModifiers')}</h3>
                                <PricingHelp />
                            </div>
                            {commonAdjustments && magicAdjustments && (
                                <AdjustmentBreakdown result={{ ...commonAdjustments, adjustments: magicAdjustments.adjustments }} magicTotals={magicAdjustments} />
                            )}
                        </section>
                    </section>
                    {generatorOpen && !preview && <ModalDialog title={t('merchant.generator')} titleId="merchant-generator-title" eyebrow={t('merchant.title')} icon={<Sparkles size={20} />} dialogWidth="min(1100px, 100%)" onClose={() => { setGeneratorOpen(false); setPreview(undefined) }}>
                        <section className={panel}>
                            <h3 className="font-display text-lg text-cream">{t('merchant.generationFilters')}</h3>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                <label className="text-sm text-muted">{t('merchant.shop')}<select className="field mt-1 w-full" value={merchant.generation.shopType} onChange={(event) => { setPreview(undefined); change({ generation: { ...merchant.generation, shopType: event.target.value } }) }}>{Object.keys(SHOP_CATEGORIES).map((key) => <option key={key} value={key}>{t(`merchant.shop.${key}` as 'merchant.shop.general')}</option>)}</select>
                                </label>{(['level', 'players', 'mundaneCount'] as const).map((key) => <label key={key} className="text-sm text-muted">{t(key === 'mundaneCount' ? 'merchant.mundane' : `merchant.${key}`)}<input className="field mt-1 w-full" type="number" min={key === 'mundaneCount' ? 0 : 1} max={key === 'level' ? 20 : undefined} step={1} value={merchant.generation[key]} onChange={(event) => { const next = Number(event.target.value); if (numeric(event.target.value, key === 'mundaneCount' ? 0 : 1, key === 'level' ? 20 : Number.MAX_SAFE_INTEGER) && Number.isSafeInteger(next)) { setPreview(undefined); change({ generation: { ...merchant.generation, [key]: next } }) } }} />
                                </label>)}
                                {generationQuantityFields.map((field) => {
                                    const { key, min, max, step } = field
                                    const inputId = `merchant-generation-${key}`
                                    const savedValue = merchant.generation[key] ?? DEFAULT_GENERATED_ITEM_MAX
                                    const draft = generationInputs[key]
                                    const invalid = draft !== undefined && !validGenerationInput(draft, field)
                                    return <div key={key}>
                                        <label htmlFor={inputId} className="text-sm text-muted">{t(`merchant.${key}`)}</label>
                                        <input id={inputId} className="field mt-1 w-full" type="number" min={min} max={max} step={step} aria-describedby={key === 'variance' ? 'merchant-variance-hint' : undefined} aria-invalid={invalid || undefined} value={draft ?? savedValue} onChange={(event) => {
                                            const value = event.target.value
                                            const next = Number(value)
                                            setGenerationInputs((current) => ({ ...current, [key]: value }))
                                            if (validGenerationInput(value, field) && next !== savedValue) {
                                                change({ generation: { ...merchant.generation, [key]: next } })
                                            }
                                        }} />
                                        {key === 'variance' && <p id="merchant-variance-hint" className="mt-1 text-xs text-muted">{t('merchant.varianceHint')}</p>}
                                    </div>
                                })}
                            </div>

                            <div className="mt-5 flex flex-wrap gap-3">
                                <button disabled={catalogStatus !== 'ready' || hasInvalidGenerationInput} className={`${actionButton} ${actionColors.yellow}`} onClick={() => setPreview(generateInventory(available, merchant.generation))}>{t('merchant.preview')}</button>
                                <button className={`${actionButton} ${actionColors.red}`} onClick={() => setGeneratorOpen(false)}>{t('merchant.cancel')}</button>
                            </div>
                        </section>
                        {catalogStatus === 'error' && <p role="alert">{t('merchant.loadError')} <button className="secondary-button" onClick={() => setCatalogAttempt((value) => value + 1)}>{t('merchant.retry')}</button>
                        </p>}
                    </ModalDialog>}
                    {preview && <ModalDialog inactive={pendingAction?.type === 'replaceStock' && Boolean(confirmationMessage)} title={t('merchant.previewTitle')} titleId="merchant-preview-title" eyebrow={t('merchant.generator')} icon={<Sparkles size={20} />} dialogWidth="min(1100px, 100%)" onClose={() => setPreview(undefined)} bodyClassName="flex min-h-0 flex-col">
                        <div className="min-h-0 overflow-y-auto px-6 pb-4">
                            <p className="my-3 text-sm text-muted">{t('merchant.previewHint')}</p>
                            <p className="mb-2 text-sm text-silver">{t('merchant.variancePreview', {
                                variance: number(merchant.generation.variance),
                                mundane: number(preview.targets.mundane),
                                magic: number(preview.targets.magic),
                            })}</p>
                            <p className="text-sm">
                                {preview.entries.reduce((sum, entry) => sum + entry.quantity, 0)} {t('merchant.quantity')} · {t('merchant.cash')}: <CurrencyDisplay valueGp={previewCash} />
                            </p>
                            {preview.shortages.length > 0 && <p role="status" className="my-3 text-amber-200">
                                {t('merchant.shortages')}: {preview.shortages.map((shortage) => {
                                    const [rarity, quantity] = shortage.split(': ')
                                    return `${label(rarity)}: ${quantity}`
                                }).join(', ')}
                            </p>}
                            {preview.entries.some((entry) => entryPrice(entry, merchant.modifiers) === null) && <p>{t('merchant.unknownCash')}</p>}
                            <Inventory showSourceChips snapshot={publicSnapshot({ ...merchant, inventory: preview.entries, showSellingPrices: true }, language)} />
                        </div>
                        <footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-border p-4">
                            <button className={`${actionButton} ${actionColors.orange}`} onClick={() => requestConfirmation({ type: 'replaceStock' })}>{t('merchant.apply')}</button>
                            <button className={`${actionButton} ${actionColors.red}`} onClick={() => setPreview(undefined)}>{t('merchant.cancel')}</button>
                        </footer>
                    </ModalDialog>}
                    <section className={`${panel} min-w-0 xl:self-stretch`}>
                        <h2 className="mb-3 flex items-center gap-2 font-display text-xl text-cream">
                            <Share2 size={19} className="shrink-0" aria-hidden="true" />{t('merchant.share')}</h2>
                        <p className="mb-4 text-sm text-muted">{t('merchant.sessionHint')}</p>{session.code && sessionMerchant() === merchant.id ? <div className="space-y-3">
                            <p role="status" className="grid gap-1">
                                <span className="flex items-center gap-2">
                                    {session.status === 'online' && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-red-500 motion-safe:animate-pulse" />}
                                    <span>{t(session.status === 'online' ? 'merchant.online' : session.status === 'connecting' ? 'merchant.connecting' : 'merchant.offline')}</span>
                                </span>
                                <span>{t('merchant.count')}: {session.count}</span>
                            </p>
                            <strong className="block font-mono text-2xl tracking-widest text-gold">{session.code}</strong>
                            <div className="flex flex-wrap gap-3">
                                <button className={`${actionButton} ${actionColors.blue}`} onClick={() => void copyShopLink()}>{t('merchant.copy')}</button>
                                <button className={`${actionButton} ${actionColors.red}`} onClick={stopSession}>{t('merchant.stop')}</button>
                            </div>
                        </div> : <button disabled={dirty || saveStatus !== 'saved'} className={`${actionButton} ${actionColors.purple}`} onClick={() => { void startSession(merchant.id, publicSnapshot(merchant, language)).catch(() => setMessage(t('merchant.offline'))) }}>{t('merchant.share')}</button>}</section>
                    <section className={`${panel} min-w-0 xl:self-stretch`}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="flex items-center gap-2 font-display text-xl text-cream">
                                <HandCoins size={19} className="shrink-0" aria-hidden="true" />{t('merchant.cash')}
                            </h2>

                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                            {COIN_UNITS.map((unit) => {
                                const coins = merchant.coins ?? coinsFromGp(merchant.cash)
                                return <label key={unit} className="flex min-w-0 items-center gap-2">
                                    <span className={'shrink-0 text-xs font-semibold currency-' + unit.toLowerCase()}>{label(unit)}</span>
                                    <input aria-label={t('merchant.cash') + ' ' + label(unit)} className={'field min-w-0 w-full currency-' + unit.toLowerCase()} type="number" min={0} step={1} value={coins[unit]} onChange={(event) => {
                                        const amount = Number(event.target.value)
                                        if (!numeric(event.target.value, 0) || !Number.isSafeInteger(amount)) return
                                        const nextCoins = { ...coins, [unit]: amount }
                                        const cash = coinsToGp(nextCoins)
                                        if (Number.isSafeInteger(Math.round(cash * 100))) change({ coins: nextCoins, cash })
                                    }} />
                                </label>
                            })}
                        </div>
                    </section>
                    <section className={`${panel} min-w-0 lg:col-span-full`}>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="flex items-center gap-2 font-display text-xl text-cream">
                                <Store size={19} className="shrink-0" aria-hidden="true" />{t('merchant.inventory')}
                            </h2>
                            <div className="flex flex-wrap gap-2">
                                <button disabled={catalogStatus !== 'ready'} className={actionButton + ' ' + actionColors.blue} onClick={() => setCatalogOpen(true)}>{t('merchant.catalog')}</button>
                                <button className={actionButton + ' ' + actionColors.green} onClick={() => setCustomDraft({ entry: createEntry(customItem(), true), editing: false })}>{t('merchant.custom')}</button>
                            </div>
                        </div>
                        {catalogStatus === 'error' && <p role="alert">{t('merchant.loadError')} <button className="secondary-button" onClick={() => setCatalogAttempt((value) => value + 1)}>{t('merchant.retry')}</button></p>}
                        <Inventory key={merchant.id} snapshot={publicSnapshot(merchant, language)} editor={{
                            modifiers: merchant.modifiers,
                            entries: merchant.inventory,
                            onChange: changeEntry,
                            onEdit: (entry) => setCustomDraft({ entry: structuredClone(entry), editing: true }),
                            onRemove: (id) => requestConfirmation({ type: 'removeItem', id }),
                        }} />
                        {catalogOpen && <CatalogPickerModal items={available} onAdd={(item, catalogSelection) => { change({ inventory: [...merchant.inventory, { ...createEntry(item), catalogSelection }] }); showNotification({ type: 'itemAdded', item }) }} onClose={() => setCatalogOpen(false)} />}
                        {customDraft && <CustomItemModal catalogItems={available} entry={customDraft.entry} editing={customDraft.editing} onClose={() => setCustomDraft(undefined)} onSave={(entry) => {
                            change({ inventory: customDraft.editing ? merchant.inventory.map((current) => current.id === entry.id ? entry : current) : [...merchant.inventory, entry] })
                            setCustomDraft(undefined)
                        }} />}
                    </section>
                </div>}</div>
            {merchant && editOpen && <MerchantEditModal key={merchant.id} merchant={merchant} onClose={() => setEditOpen(false)} onSave={(draft) => { change(draft); setEditOpen(false) }} />}
            {merchant && portraitOpen && <PortraitModal key={merchant.id} hasPortrait={Boolean(merchant.photo)} onClose={() => setPortraitOpen(false)} onSave={(photo) => { change({ photo }); setPortraitOpen(false) }} />}
            {merchant && settingsOpen && <ModalDialog inactive={pendingAction?.type === 'removeModifier' && Boolean(confirmationMessage)} title={t('merchant.settings')} titleId="merchant-settings-title" eyebrow={t('merchant.information')} icon={<Settings size={20} />} onClose={() => setSettingsOpen(false)}>
                <PricingModifierFields modifiers={merchant.modifiers} setModifiers={(update) => change({ modifiers: typeof update === 'function' ? update(merchant.modifiers) : update })} onRemoveModifier={(id) => requestConfirmation({ type: 'removeModifier', id })} />
                <label className="mt-4 flex items-center gap-2 text-sm text-gold">
                    <Checkbox checked={merchant.showCash} onChange={(event) => change({ showCash: event.target.checked })} />
                    {t('merchant.showCash')}
                </label>
                <label className="mt-3 flex items-center gap-2 text-sm text-gold">
                    <Checkbox checked={merchant.showSellingPrices ?? false} onChange={(event) => change({ showSellingPrices: event.target.checked })} />
                    {t('merchant.showSellingPrices')}
                </label>
            </ModalDialog>}
            {pendingAction && confirmationMessage && <AlertDialog
                title={t(`merchant.confirm.${pendingAction.type}Title`)}
                message={confirmationMessage}
                onCancel={() => setConfirmation(undefined)}
                onConfirm={confirmAction}
            />}
            <Notification
                text={notification?.type === 'itemAdded' ? <Trans
                    i18nKey="merchant.itemAdded"
                    values={{ name: itemName(notification.item, language) }}
                    components={{ itemName: <strong /> }}
                /> : notification?.type === 'linkCopied' ? t('merchant.copied') : undefined}
                textColor="#ffffff"
                icon={<Check size={16} />}
                iconColor="#4ade80"
                notificationKey={notification?.revision}
            />
            {detail && <ItemModal item={detail} onClose={() => setDetail(undefined)} />}
        </div>
    </main>
}
