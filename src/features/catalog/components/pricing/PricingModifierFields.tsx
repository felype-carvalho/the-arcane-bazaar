import { useState, type Dispatch, type SetStateAction } from 'react'
import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'
import { ECONOMY_OPTIONS, MAGIC_FREQUENCY_OPTIONS, MARKET_OPTIONS, NEGOTIATION_OPTIONS, REPUTATION_OPTIONS, type PricingModifierOption } from '../../model/pricing'
import type { PricingModifiers } from '../../types'

export function PricingModifierFields({ modifiers, setModifiers, showMagic = true, onRemoveModifier }: {
    modifiers: PricingModifiers
    setModifiers: Dispatch<SetStateAction<PricingModifiers>>
    showMagic?: boolean
    onRemoveModifier?: (id: string) => void
}) {
    const { t, percent } = useInterfaceTranslation()
    const [customName, setCustomName] = useState('')
    const [customPercent, setCustomPercent] = useState('')
    const addModifier = () => {
        const percent = Number(customPercent)
        if (!customName.trim() || !Number.isFinite(percent)) return
        setModifiers((current) => ({ ...current, custom: [...current.custom, { id: crypto.randomUUID(), name: customName.trim(), percent }] }))
        setCustomName('')
        setCustomPercent('')
    }

    return (
        <details className="breakdown group mt-3">
            <summary className="font-bold text-white!">{t("pricing.modifiers")} <ChevronDown size={13} /></summary>
            <div className="border-t border-border/70 px-3 py-3">
                <div className="grid grid-cols-1 gap-3">
                    <SelectField label={t("pricing.economy")} value={modifiers.economy} onChange={(economy) => setModifiers((current) => ({ ...current, economy }))} options={ECONOMY_OPTIONS} />
                    <SelectField label={t("pricing.market")} value={modifiers.market} onChange={(market) => setModifiers((current) => ({ ...current, market }))} options={MARKET_OPTIONS} />
                    <SelectField label={t("pricing.reputation")} value={modifiers.reputation} onChange={(reputation) => setModifiers((current) => ({ ...current, reputation }))} options={REPUTATION_OPTIONS} />
                    <SelectField label={t("pricing.negotiation")} value={modifiers.negotiation} onChange={(negotiation) => setModifiers((current) => ({ ...current, negotiation }))} options={NEGOTIATION_OPTIONS} />
                    {showMagic && <SelectField label={t("pricing.magicFrequency")} value={modifiers.magicFrequency} onChange={(magicFrequency) => setModifiers((current) => ({ ...current, magicFrequency }))} options={MAGIC_FREQUENCY_OPTIONS} />}
                </div>

                <div className="mt-4 border-t border-border/70 pt-4">
                    <p className="field-label text-white!">{t("pricing.customModifier")}</p>
                    <div className="mt-1.5 grid grid-cols-[1fr_80px_36px] gap-2">
                        <input aria-label={t("pricing.modifierName")} className="field min-w-0 placeholder:text-white!" value={customName} onChange={(event) => setCustomName(event.target.value)} placeholder={t("pricing.modifierNamePlaceholder")} />
                        <input aria-label={t("pricing.modifierPercent")} className="field min-w-0 placeholder:text-white!" type="number" value={customPercent} onChange={(event) => setCustomPercent(event.target.value)} placeholder="%" onKeyDown={(event) => { if (event.key === 'Enter') addModifier() }} />
                        <button className="icon-button border border-gold/30 text-gold" onClick={addModifier} aria-label={t("pricing.addModifier")}><Plus size={16} /></button>
                    </div>
                    {modifiers.custom.length > 0 && (
                        <ul className="mt-2 space-y-1.5">
                            {modifiers.custom.map((modifier) => (
                                <li key={modifier.id} className="flex items-center justify-between rounded border border-border bg-surface px-2.5 py-2 text-[11px] text-cream">
                                    <span>{modifier.name} <span className="text-gold">{percent(modifier.percent)}</span></span>
                                    <button type="button" className="text-muted hover:text-red-400" onClick={() => {
                                        if (onRemoveModifier) onRemoveModifier(modifier.id)
                                        else setModifiers((current) => ({ ...current, custom: current.custom.filter((entry) => entry.id !== modifier.id) }))
                                    }} aria-label={t("common.removeNamed", { name: modifier.name })}><Trash2 size={13} /></button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </details>
    )
}

function SelectField<T extends string>({ label, value, onChange, options }: { label: string, value: T, onChange: (value: T) => void, options: readonly PricingModifierOption<T>[] }) {
    const { t, label: translateLabel, percent } = useInterfaceTranslation()
    return (
        <label className="block min-w-0">
            <span className="field-label text-white!">{label}</span>
            <select className="field mt-1.5 w-full" value={value} onChange={(event) => onChange(event.target.value as T)}>
                {options.map((option) => <option key={option.value} value={option.value}>{translateLabel(option.label)} · {option.isBase ? `${t("pricing.baseOption")} (` : ''}{t("pricing.buyAbbreviation")} {percent(option.buyPercent)} | {t("pricing.sellAbbreviation")} {percent(option.sellPercent)}{option.isBase ? ')' : ''}</option>)}
            </select>
        </label>
    )
}
