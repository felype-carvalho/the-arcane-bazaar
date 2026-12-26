import { useState } from 'react'
import { Pencil, Sparkles } from 'lucide-react'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { AlertDialog } from '@/components/ui/AlertDialog'
import { useInterfaceTranslation } from '@/app/i18n'
import { ALIGNMENTS, SPECIES, alignmentValue, generateIdentity } from '../model/identity'
import type { Merchant } from '../types'

type IdentityDraft = Pick<Merchant, 'name' | 'location' | 'alignment' | 'species'>

export function MerchantEditModal({ merchant, onSave, onClose }: { merchant: Merchant; onSave: (draft: IdentityDraft) => void; onClose: () => void }) {
    const { t, language } = useInterfaceTranslation()
    const [draft, setDraft] = useState<IdentityDraft>({ name: merchant.name, location: merchant.location, alignment: alignmentValue(merchant.alignment), species: merchant.species ?? merchant.race ?? '' })
    const [confirmIdentity, setConfirmIdentity] = useState(false)
    const patch = (value: Partial<IdentityDraft>) => setDraft((current) => ({ ...current, ...value }))
    return <ModalDialog inactive={confirmIdentity} title={t('merchant.edit')} titleId="merchant-edit-title" eyebrow={t('merchant.title')} icon={<Pencil size={20} />} onClose={onClose} dialogWidth="min(640px, 100%)">
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSave(draft) }}>
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm text-gold">{t('merchant.name')}<input autoFocus className="field mt-1 w-full" value={draft.name} onChange={(event) => patch({ name: event.target.value })} /></label>
                <label className="text-sm text-gold">{t('merchant.location')}<input className="field mt-1 w-full" value={draft.location} onChange={(event) => patch({ location: event.target.value })} /></label>
                <label className="text-sm text-gold">{t('merchant.alignment')}<select className="field mt-1 w-full" value={draft.alignment} onChange={(event) => patch({ alignment: event.target.value })}>
                    {ALIGNMENTS.map((value) => <option key={value} value={value}>{t(`merchant.alignment.${value}`)}</option>)}
                    {!ALIGNMENTS.some((value) => value === draft.alignment) && <option value={draft.alignment}>{draft.alignment}</option>}
                </select></label>
                <label className="text-sm text-gold">{t('merchant.species')}<input className="field mt-1 w-full" list="merchant-species" value={SPECIES.some((value) => value === draft.species) ? t(`merchant.species.${draft.species}` as 'merchant.species.Elf') : draft.species} onChange={(event) => { const value = event.target.value; patch({ species: SPECIES.find((species) => t(`merchant.species.${species}`) === value) ?? value }) }} /><datalist id="merchant-species">{SPECIES.map((species) => <option key={species} value={t(`merchant.species.${species}`)} />)}</datalist></label>
            </div>
            <button type="button" className="primary-button [--button-border:#96762d] [--button-top:#69501c] [--button-bottom:#503b12]" onClick={() => setConfirmIdentity(true)}><Sparkles size={16} />{t('merchant.identity')}</button>
            <div className="flex justify-end gap-3">
                <button type="button" className="primary-button" onClick={onClose}>{t('merchant.cancel')}</button>
                <button type="submit" className="primary-button [--button-border:#28734b] [--button-top:#20543b] [--button-bottom:#173f2c]">{t('merchant.save')}</button>
            </div>
        </form>
        {confirmIdentity && <AlertDialog
            title={t('merchant.confirm.generateIdentityTitle')}
            message={t('merchant.confirm.generateIdentity')}
            onCancel={() => setConfirmIdentity(false)}
            onConfirm={() => {
                const identity = generateIdentity()
                const places = language === 'pt-BR' ? ['Praça do Mercado', 'Porto Antigo', 'Bairro das Lanternas', 'Estrada Real'] : ['Market Square', 'Old Harbor', 'Lantern Quarter', 'Kingsroad']
                setDraft({ name: identity.name, location: places[identity.locationIndex], alignment: identity.alignment, species: identity.species })
                setConfirmIdentity(false)
            }}
        />}
    </ModalDialog>
}
