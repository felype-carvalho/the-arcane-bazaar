import { useState, type FormEvent } from 'react'
import { Pencil } from 'lucide-react'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { useInterfaceTranslation } from '@/app/i18n'
import type { Item } from '@/features/catalog/types'
import type { MerchantInventoryEntry } from '../types'
import { MAGIC_RARITIES } from '../model/merchant'

interface CustomItemModalProps {
    entry: MerchantInventoryEntry
    editing: boolean
    onSave: (entry: MerchantInventoryEntry) => void
    onClose: () => void
}

export function CustomItemModal({ entry, editing, onSave, onClose }: CustomItemModalProps) {
    const { t, label } = useInterfaceTranslation()
    const [type, setType] = useState(entry.item.type)
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const name = String(data.get('name')).trim()
        if (!name) return
        const base = String(data.get('base'))
        const price = String(data.get('price'))
        onSave({
            ...entry,
            item: { ...entry.item, name, description: String(data.get('description')), type, rarity: type === 'Magic' ? data.get('rarity') as Item['rarity'] : 'None', basePriceGp: base === '' ? null : Number(base) },
            quantity: Number(data.get('quantity')),
            manualPrice: price === '' ? null : Number(price),
        })
    }
    return <ModalDialog title={t(editing ? 'merchant.editItem' : 'merchant.custom')} titleId="merchant-custom-title" eyebrow={t('merchant.inventory')} icon={<Pencil size={20} />} onClose={onClose} dialogWidth="min(640px, 100%)">
        <form className="space-y-4 p-4" onSubmit={submit}>
            <label className="block text-sm text-gold">{t('merchant.name')}<input autoFocus name="name" required pattern=".*\S.*" className="field mt-1 w-full" defaultValue={entry.item.name} /></label>
            <label className="block text-sm text-gold">{t('merchant.description')}<textarea name="description" className="field mt-1 w-full" defaultValue={entry.item.description} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-gold">{t('merchant.type')}<select className="field mt-1 w-full" value={type} onChange={(event) => setType(event.target.value as Item['type'])}><option value="Common">{t('merchant.common')}</option><option value="Magic">{t('merchant.magic')}</option></select></label>
                {type === 'Magic' && <label className="block text-sm text-gold">{t('merchant.rarity')}<select name="rarity" className="field mt-1 w-full" defaultValue={entry.item.rarity === 'None' ? 'Common' : entry.item.rarity}>{MAGIC_RARITIES.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>}
                <label className="block text-sm text-gold">{t('merchant.base')}<input name="base" className="field mt-1 w-full" type="number" min={0} step="any" defaultValue={entry.item.basePriceGp ?? ''} /></label>
                <label className="block text-sm text-gold">{t('merchant.quantity')}<input name="quantity" className="field mt-1 w-full" required type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} defaultValue={entry.quantity} /></label>
                <label className="block text-sm text-gold">{t('merchant.price')}<input name="price" className="field mt-1 w-full" type="number" min={0} step="any" placeholder={t('merchant.automatic')} defaultValue={entry.manualPrice ?? ''} /></label>
            </div>
            <div className="flex flex-wrap justify-end gap-3">
                <button type="button" className="primary-button" onClick={onClose}>{t('merchant.cancel')}</button>
                <button type="submit" className="primary-button [--button-border:#28734b] [--button-top:#20543b] [--button-bottom:#173f2c]" >{t('merchant.saveItem')}</button>
            </div>
        </form>
    </ModalDialog>
}
