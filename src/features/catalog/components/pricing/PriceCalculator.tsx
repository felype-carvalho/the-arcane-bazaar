import { PricingModifierFields } from './PricingModifierFields'
import { Tooltip } from '@/components/ui/Tooltip'
import { useInterfaceTranslation } from '@/app/i18n'
import { baseOptionName, baseOptionNameTooltip } from '../../model/item-translations'
import { type Dispatch, type SetStateAction } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { CurrencyDisplay } from './CurrencyDisplay'
import { calculatePricing } from '../../model/pricing'
import type { Item, PricingModifiers, VariantBaseOption } from '../../types'
import { SourceChip } from '../item/SourceChip'
import { CraftingTooltip } from './CraftingTooltip'
import { COIN_UNITS, COIN_VALUE_GP } from '../../model/currency'
import { PricingHelp } from './PricingHelp'

interface PriceCalculatorProps {
    item: Item
    effectiveItem?: Item
    pendingSelection?: 'groupOption' | 'baseItem'
    selectedOption?: VariantBaseOption
    modifiers: PricingModifiers
    setModifiers: Dispatch<SetStateAction<PricingModifiers>>
    manualPrice: string
    setManualPrice: (value: string) => void
}

function PriceValue({ value }: { value: number | null | undefined }) {
    const { t } = useInterfaceTranslation()
    return value == null ? <span className="text-muted">{t("pricing.variable")}</span> : <CurrencyDisplay valueGp={value} />
}

export function PriceCalculator({ item, effectiveItem, pendingSelection, selectedOption, modifiers, setModifiers, manualPrice, setManualPrice }: PriceCalculatorProps) {
    const { t, label, percent, language } = useInterfaceTranslation()
    const storedAmounts: string[] = manualPrice.startsWith('[') ? JSON.parse(manualPrice) as string[] : [manualPrice, '', '']
    const amounts = storedAmounts.length === 3
        ? ['', storedAmounts[0], '', storedAmounts[1], storedAmounts[2]]
        : storedAmounts
    const numbers = amounts.map((value) => value === '' ? 0 : Number(value))
    const invalidAmount = numbers.some((value) => !Number.isFinite(value) || value < 0)
    const manualValue = amounts.every((value) => value === '') ? null : invalidAmount ? NaN : numbers.reduce((total, value, index) => total + value * COIN_VALUE_GP[COIN_UNITS[index]], 0)
    const pending = pendingSelection ?? (!effectiveItem && item.variantOptions ? 'baseItem' : undefined)
    const pricingItem = pending ? undefined : effectiveItem ?? item
    const result = pricingItem ? calculatePricing(pricingItem, modifiers, manualValue) : null

    return (
        <section className="border-t border-border px-5 py-5" aria-labelledby="calculator-title">
            <div className="mb-4 flex items-center justify-between">
                <div>
                    <div className="mt-1 flex items-center gap-1">
                        <h3 id="calculator-title" className="font-display text-sm text-cream">{t("pricing.eyebrow")}</h3>
                        <PricingHelp />
                    </div>
                </div>
                <SlidersHorizontal size={17} className="text-gold" />
            </div>

            {selectedOption && (
                <div className="selected-base-price-card mb-4">
                    <div className="mb-3 flex min-w-0 items-center justify-between gap-3">
                        <Tooltip content={baseOptionNameTooltip(selectedOption)}><span className="truncate font-display text-xs text-cream">{baseOptionName(selectedOption, language)}</span></Tooltip>
                        <SourceChip source={selectedOption.baseSource} />
                    </div>
                    <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-[11px]">
                        <dt className="text-muted">{t("variants.baseItem")}</dt><dd className="font-display text-cream"><PriceValue value={selectedOption.basePriceGp} /></dd>
                        <dt className="text-muted">{t("pricing.variant")}</dt><dd className="font-display text-cream"><PriceValue value={selectedOption.variantPriceGp} /></dd>
                        <dt className="border-t border-gold/20 pt-2 font-display text-gold">{t("pricing.combined")}</dt><dd className="border-t border-gold/20 pt-2 font-display text-gold-bright"><PriceValue value={selectedOption.effectivePriceGp} /></dd>
                    </dl>
                </div>
            )}

            {pricingItem && (
                <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                    <span className="field-label col-span-full text-xs!">{t("pricing.customBasePrice")}</span>
                    {COIN_UNITS.map((unit, index) => <label className="block min-w-0" key={unit}>
                        <span className={`field-label text-xs! currency-${unit.toLowerCase()}`}>{label(unit)}</span>
                        <input className={`field mt-1.5 w-full text-sm! currency-${unit.toLowerCase()}`} type="number" min="0" step="any" aria-label={t('pricing.manualPrice', { unit: label(unit) })} aria-invalid={manualValue != null && (!Number.isFinite(manualValue) || manualValue <= 0)} value={amounts[index]} onChange={(event) => {
                            const next = [...amounts]
                            next[index] = event.target.value
                            setManualPrice(next.every((value) => value === '') ? '' : JSON.stringify(next))
                        }} />
                    </label>)}
                </div>
            )}

            {!pricingItem ? (
                <div className="mt-5 rounded border border-gold/20 bg-gold/5 p-3 text-[11px] leading-5 text-amber-100/70">{pending === 'groupOption' ? t("pricing.pendingVersion") : t("pricing.pendingBase")}</div>
            ) : result ? (
                <div className="mt-5">
                    <output className="base-price-card" aria-label={t("pricing.basePrice")}>
                        <span>{t("pricing.basePrice")}</span>
                        <div className="flex items-center gap-2"><strong><CurrencyDisplay valueGp={result.basePrice} /></strong><CraftingTooltip basePriceGp={result.basePrice} /></div>
                    </output>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="price-result buy">
                            <span>{t("pricing.buy")}</span>
                            <strong><CurrencyDisplay valueGp={result.buyPrice} /></strong>
                            <small>{percent(result.buyTotalPercent)} {t("pricing.adjustmentSuffix")}</small>
                        </div>
                        <div className="price-result sell">
                            <span>{t("pricing.sell")}</span>
                            <strong><CurrencyDisplay valueGp={result.sellPrice} /></strong>
                            <small>{t("pricing.sellBase", { value: result.sellBasePercent })} {percent(result.sellTotalPercent)}</small>
                        </div>
                    </div>
                    <div className="breakdown mt-3">
                        <div className="breakdown-title">{t("pricing.breakdown")}</div>
                        <div className="space-y-1.5 border-t border-border/70 px-3 py-2">
                            <div className="grid grid-cols-[1fr_44px_44px] gap-1 font-display text-[10px] leading-4 uppercase tracking-[.08em] text-gold">
                                <span>{t("pricing.adjustment")}</span><span className="text-right">{t("pricing.buyAbbreviation")}</span><span className="text-right">{t("pricing.sellAbbreviation")}</span>
                            </div>
                            {result.adjustments.map((adjustment, index) => (
                                <div key={`${adjustment.group ? `${label(adjustment.group)} · ${label(adjustment.optionLabel ?? '')}` : adjustment.label}-${index}`} className="grid grid-cols-[1fr_44px_44px] gap-1 text-[11px] leading-4">
                                    <span className="breakdown-label">{adjustment.group ? `${label(adjustment.group)} · ${label(adjustment.optionLabel ?? '')}` : adjustment.label}</span>
                                    <Percentage value={adjustment.buyPercent} />
                                    <Percentage value={adjustment.sellPercent} />
                                </div>
                            ))}
                            <div className="breakdown-total grid grid-cols-[1fr_44px_44px] gap-1 pt-2 text-[11px] leading-4">
                                <span>{t("pricing.total")}</span>
                                <Percentage value={result.buyTotalPercent} />
                                <Percentage value={result.sellTotalPercent} />
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="mt-5 rounded border border-amber-400/20 bg-amber-400/5 p-3 text-[11px] leading-5 text-amber-100/70">{t("pricing.positivePriceHint")}</div>
            )}

            <PricingModifierFields modifiers={modifiers} setModifiers={setModifiers} showMagic={pricingItem?.type === 'Magic'} />


        </section>
    )
}

function Percentage({ value }: { value: number }) {
    const { percent } = useInterfaceTranslation()
    const tone = value > 0 ? 'positive' : value < 0 ? 'negative' : 'neutral'
    return <span className={`breakdown-percentage ${tone}`}>{percent(value)}</span>
}
