import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, RefreshCw, Save, X } from 'lucide-react'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { AlertDialog } from '@/components/ui/AlertDialog'
import { useInterfaceTranslation } from '@/app/i18n'
import { areCatalogTextsLoaded, loadCatalogTexts, presentItem } from '@/features/catalog/model/item-translations'
import { CATEGORIES } from '@/features/catalog/model/items/categories'
import { RARITIES } from '@/features/catalog/model/filtering'
import { resolveItemSelection } from '@/features/catalog/model/items/resolve-item-selection'
import type { Item } from '@/features/catalog/types'
import type { MerchantInventoryEntry } from '../types'
import { findCatalogFamily, findCatalogSelection, saveItemDraft } from '../model/item-editor'
import { AdvancedItemFields, type AdvancedItemRemoval } from './AdvancedItemFields'
import { ItemConfiguration } from './ItemConfiguration'
import { merchantAction, merchantColors } from './merchant-actions'

interface CustomItemModalProps {
    entry: MerchantInventoryEntry
    editing: boolean
    catalogItems?: Item[]
    onSave: (entry: MerchantInventoryEntry) => void
    onClose: () => void
}

export function CustomItemModal(props: CustomItemModalProps) {
    const { t, language } = useInterfaceTranslation()
    const [ready, setReady] = useState(props.entry.custom || language !== 'pt-BR' || areCatalogTextsLoaded())
    const [failed, setFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)
    useEffect(() => {
        if (ready) return
        let active = true
        setFailed(false)
        void loadCatalogTexts().then(() => { if (active) setReady(true) }).catch(() => { if (active) setFailed(true) })
        return () => { active = false }
    }, [ready, attempt])
    if (!ready) return <ModalDialog title={t('merchant.editItem')} titleId="merchant-editor-loading" eyebrow={t('merchant.inventory')} icon={<Pencil size={20} />} onClose={props.onClose}>
        <p role="status">{t(failed ? 'merchant.loadError' : 'merchant.connecting')}</p>
        {failed && <button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}><RefreshCw size={14} aria-hidden="true" />{t('merchant.retry')}</button>}
    </ModalDialog>
    return <ItemEditorForm {...props} />
}

function ItemEditorForm({ entry, editing, catalogItems = [], onSave, onClose }: CustomItemModalProps) {
    const { t, label, language } = useInterfaceTranslation()
    const [draftLanguage] = useState(language)
    const [original, setOriginal] = useState(entry.item)
    const [item, setItem] = useState(() => structuredClone(presentItem(entry.item, draftLanguage)))
    const [modified, setModified] = useState(false)
    const family = findCatalogFamily(entry, catalogItems)
    const [selection, setSelection] = useState(() => family ? findCatalogSelection(entry, family) : entry.catalogSelection)
    const [quantity, setQuantity] = useState(String(entry.quantity))
    const [price, setPrice] = useState(entry.manualPrice === null ? '' : String(entry.manualPrice))
    const [pending, setPending] = useState(false)
    const [confirmation, setConfirmation] = useState<{
        action: AdvancedItemRemoval | 'replaceConfiguration'
        apply: () => void
    }>()
    const change = (patch: Partial<Item>) => { setItem((current) => ({ ...current, ...patch })); setModified(true) }
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (pending || !item.name.trim() || !Number.isSafeInteger(Number(quantity)) || Number(quantity) < 0 || quantity === '' || (price !== '' && (!Number.isFinite(Number(price)) || Number(price) < 0))) return
        const saved = saveItemDraft(original, { ...item, name: item.name.trim() }, draftLanguage)
        onSave({ ...entry, item: saved, catalogSelection: selection, quantity: Number(quantity), manualPrice: price === '' ? null : Number(price) })
    }
    return <ModalDialog inactive={Boolean(confirmation)} title={t(editing ? 'merchant.editItem' : 'merchant.custom')} titleId="merchant-custom-title" eyebrow={t('merchant.inventory')} icon={<Pencil size={20} />} onClose={onClose} dialogWidth="min(900px, 100%)">
        <form className="space-y-4" onSubmit={submit}>
            <label className="block text-sm text-gold">{t('merchant.name')}<input autoFocus required pattern=".*\S.*" className="field mt-1 w-full" value={item.name} onChange={(event) => change({ name: event.target.value })} /></label>
            <label className="block text-sm text-gold">{t('merchant.description')}<textarea className="field mt-1 min-h-16 w-full resize-y py-2!" value={item.description} onChange={(event) => change({ description: event.target.value, descriptionBlocks: [{ type: 'paragraph', text: event.target.value }] })} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm text-gold">{t('merchant.type')}<select className="field mt-1 w-full" value={item.type} onChange={(event) => change({ type: event.target.value as Item['type'] })}><option value="Common">{t('merchant.common')}</option><option value="Magic">{t('merchant.magic')}</option></select></label>
                <label className="text-sm text-gold">{t('merchant.rarity')}<select className="field mt-1 w-full" value={item.rarity} onChange={(event) => change({ rarity: event.target.value as Item['rarity'] })}>{RARITIES.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>
                <label className="text-sm text-gold">{t('filters.category')}<select className="field mt-1 w-full" value={item.category} onChange={(event) => { const category = event.target.value as Item['category']; change({ category, categories: [...new Set([category, ...item.categories.filter((value) => value !== item.category)])] }) }}>{[...CATEGORIES].sort((a, b) => label(a).localeCompare(label(b), language)).map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>
                <label className="text-sm text-gold">{t('merchant.base')}<input className="field mt-1 w-full" type="number" min={0} step="any" value={item.basePriceGp ?? ''} onChange={(event) => change({ basePriceGp: event.target.value === '' ? null : Number(event.target.value) })} /></label>
                <label className="text-sm text-gold">{t('merchant.quantity')}<input className="field mt-1 w-full" required type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
                <label className="text-sm text-gold">{t('merchant.override')}<input className="field mt-1 w-full" type="number" min={0} step="any" placeholder={t('merchant.automatic')} value={price} onChange={(event) => setPrice(event.target.value)} /></label>
            </div>
            <details className="rounded border border-border p-4"><summary className="cursor-pointer font-display text-sm text-gold">{t('merchant.advanced')}</summary><div className="mt-4 space-y-5">
                {family && (family.groupOptions || family.variantOptions) && <ItemConfiguration family={family} groupId={selection?.groupId} baseId={selection?.baseId} onChange={(groupId, baseId) => {
                    const apply = () => {
                        const resolved = resolveItemSelection(family, groupId, baseId)
                        setSelection({ familyId: family.id, groupId, baseId: resolved.selectedBaseOption?.id })
                        setPending(Boolean(resolved.pendingSelection))
                        setModified(false)
                        if (!resolved.pendingSelection) {
                            const next = structuredClone(resolved.effectiveItem)
                            setOriginal(next)
                            setItem(presentItem(next, draftLanguage))
                        }
                    }
                    if (modified) setConfirmation({ action: 'replaceConfiguration', apply })
                    else apply()
                }} />}
                <AdvancedItemFields item={item} onChange={change} onConfirmRemoval={(action, apply) => setConfirmation({ action, apply })} />
            </div></details>
            {pending && <p role="status" className="text-sm text-gold">{t('merchant.selectConfiguration')}</p>}
            <div className="flex flex-wrap justify-end gap-3">
                <button type="button" className="primary-button" onClick={onClose}><X size={14} aria-hidden="true" />{t('merchant.cancel')}</button>
                <button type="submit" disabled={pending} className={`${merchantAction} ${merchantColors.green}`}><Save size={14} aria-hidden="true" />{t('merchant.saveItem')}</button>
            </div>
        </form>
        {confirmation && <AlertDialog
            title={t(`merchant.confirm.${confirmation.action}Title`)}
            message={t(`merchant.confirm.${confirmation.action}`)}
            onCancel={() => setConfirmation(undefined)}
            onConfirm={() => { setConfirmation(undefined); confirmation.apply() }}
        />}
    </ModalDialog>
}
