import { useInterfaceTranslation } from '@/app/i18n'
import type { PricingResult } from '../../types'

type AdjustmentTotals = Pick<PricingResult, 'buyTotalPercent' | 'sellTotalPercent'>

export function AdjustmentBreakdown({ result, magicTotals }: {
    result: Pick<PricingResult, 'adjustments'> & AdjustmentTotals
    magicTotals?: AdjustmentTotals
}) {
    const { t, label } = useInterfaceTranslation()

    return (
        <div className="breakdown">
            <div className="breakdown-title">{t("pricing.breakdown")}</div>
            <div className="space-y-1.5 border-t border-border/70 px-3 py-2">
                <div className="grid grid-cols-[minmax(0,1fr)_54px_54px] gap-1 font-display text-[10px] leading-4 tracking-[.08em] text-gold">
                    <span>{t("pricing.adjustment")}</span>
                    <span className="text-right">{t("pricing.buyColumn")}</span>
                    <span className="text-right">{t("pricing.sellColumn")}</span>
                </div>
                {result.adjustments.map((adjustment, index) => (
                    <div key={`${adjustment.group ? `${label(adjustment.group)} · ${label(adjustment.optionLabel ?? '')}` : adjustment.label}-${index}`} className="grid grid-cols-[minmax(0,1fr)_54px_54px] gap-1 text-[11px] leading-4">
                        <span className="breakdown-label">{adjustment.group ? `${label(adjustment.group)} · ${label(adjustment.optionLabel ?? '')}` : adjustment.label}</span>
                        <Percentage value={adjustment.buyPercent} />
                        <Percentage value={adjustment.sellPercent} />
                    </div>
                ))}
                <div className="breakdown-total grid grid-cols-[minmax(0,1fr)_54px_54px] gap-1 pt-2 text-[11px] leading-4">
                    <span>{magicTotals ? t("pricing.totalCommon") : t("pricing.total")}</span>
                    <Percentage value={result.buyTotalPercent} />
                    <Percentage value={result.sellTotalPercent} />
                </div>
                {magicTotals && <div className="breakdown-total grid grid-cols-[minmax(0,1fr)_54px_54px] gap-1 pt-2 text-[11px] leading-4">
                    <span>{t("pricing.totalMagic")}</span>
                    <Percentage value={magicTotals.buyTotalPercent} />
                    <Percentage value={magicTotals.sellTotalPercent} />
                </div>}
            </div>
        </div>
    )
}

function Percentage({ value }: { value: number }) {
    const { percent } = useInterfaceTranslation()
    const tone = value > 0 ? 'positive' : value < 0 ? 'negative' : 'neutral'
    return <span className={`breakdown-percentage ${tone}`}>{percent(value)}</span>
}
